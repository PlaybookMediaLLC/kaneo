import { and, eq, gt, isNotNull, isNull, lte, or } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import {
  createSesDomainIdentity,
  getSesDomainIdentity,
  isSesIdentityConfigured,
  putSesMailFromDomain,
  SES_MAIL_FROM_SPF_VALUE,
  sesDkimCnameTarget,
  sesMailFromMxValue,
} from "@kaneo/email/quills/ses-identity";
import {
  withQuillsSystemWorkspace,
  type Database,
} from "../../../database/quills/client";
import {
  emailSendingDomains,
  type SendingDomainDnsRecord,
} from "../../../database/quills/schema/channel-accounts";
import { recordQuillsChange } from "../../events";
import { enqueueQuillsJobs } from "../queue";
import {
  buildInitialSendingDomainRecords,
  defaultDnsAdapter,
  verifySendingDomainRecords,
  type DnsLookupAdapter,
} from "./sending-domain-dns";

export {
  buildInitialSendingDomainRecords,
  verifySendingDomainRecords,
  type DnsLookupAdapter,
} from "./sending-domain-dns";

const DEMOTION_WINDOW_MS = 24 * 60 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;

async function ensureSesRecords(
  domain: string,
  mailFromLabel: string,
  records: SendingDomainDnsRecord[],
  ownershipFound: boolean,
): Promise<{ records: SendingDomainDnsRecord[]; providerRegion: string }> {
  const region =
    process.env.EMAIL_SES_REGION ?? process.env.AWS_REGION ?? "us-east-1";
  const existing = await getSesDomainIdentity(domain).catch(() => null);
  const resolved = existing
    ? { identity: existing, preexisting: true }
    : await createSesDomainIdentity(domain);
  const tokens = resolved.identity.dkimTokens ?? [];
  if (ownershipFound && !resolved.preexisting) {
    await putSesMailFromDomain(domain, mailFromLabel).catch(() => undefined);
  }
  const ownership = records.filter((r) => r.purpose === "ownership");
  const mailFromHost = `${mailFromLabel}.${domain}`;
  const dkim: SendingDomainDnsRecord[] = tokens.map((token: string) => ({
    type: "CNAME",
    host: `${token}._domainkey.${domain}`,
    value: sesDkimCnameTarget(token, {
      region,
      signingHostedZone: resolved.identity.signingHostedZone,
    }),
    purpose: "dkim",
  }));
  const mailFrom: SendingDomainDnsRecord[] = [
    {
      type: "MX",
      host: mailFromHost,
      value: sesMailFromMxValue(region),
      priority: 10,
      purpose: "mail-from",
    },
    {
      type: "TXT",
      host: mailFromHost,
      value: SES_MAIL_FROM_SPF_VALUE,
      purpose: "mail-from",
    },
  ];
  return {
    records: [...ownership, ...dkim, ...mailFrom],
    providerRegion: region,
  };
}

function nextDomainStatus(
  row: typeof emailSendingDomains.$inferSelect,
  passedAll: boolean,
  anyUnanswered: boolean,
  hasDkimRecord: boolean,
  now: Date,
) {
  if (passedAll) {
    return {
      status: "verified" as const,
      verifiedAt: row.verifiedAt ?? now,
      failureReason: null as string | null,
      failingSince: null as Date | null,
    };
  }
  if (anyUnanswered) {
    return {
      status: row.status,
      verifiedAt: row.verifiedAt,
      failureReason: row.failureReason,
      failingSince: row.failingSince,
    };
  }
  const reason = hasDkimRecord ? "dns_missing" : "dkim_selector_required";
  if (row.status === "verified") {
    const firstFailure = row.failingSince ?? now;
    if (now.getTime() - firstFailure.getTime() >= DEMOTION_WINDOW_MS) {
      return {
        status: "failed" as const,
        verifiedAt: null,
        failureReason: reason,
        failingSince: firstFailure,
      };
    }
    return {
      status: "verified" as const,
      verifiedAt: row.verifiedAt,
      failureReason: null,
      failingSince: firstFailure,
    };
  }
  return {
    status: "pending" as const,
    verifiedAt: null,
    failureReason: reason,
    failingSince: row.failingSince ?? now,
  };
}

async function performDomainVerification(
  row: typeof emailSendingDomains.$inferSelect,
  customDns?: DnsLookupAdapter,
) {
  const baseRecords =
    row.dnsRecords.length > 0
      ? row.dnsRecords
      : buildInitialSendingDomainRecords(row.domain, row.dkimSelector);
  const { adapter, cancel } = customDns
    ? { adapter: customDns, cancel: () => undefined }
    : defaultDnsAdapter();
  const timer = setTimeout(cancel, 5000);
  try {
    const initial = await verifySendingDomainRecords(
      row.domain,
      baseRecords,
      adapter,
    );
    if (!isSesIdentityConfigured()) {
      return {
        provider: "dns_only" as const,
        providerRegion: row.providerRegion,
        verification: initial,
      };
    }
    const provisioned = await ensureSesRecords(
      row.domain,
      row.mailFromLabel,
      baseRecords,
      initial.ownershipFound,
    );
    const verification = await verifySendingDomainRecords(
      row.domain,
      provisioned.records,
      adapter,
    );
    return {
      provider: "ses" as const,
      providerRegion: provisioned.providerRegion,
      verification,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function writeDomainOutcome(
  workspaceId: string,
  rowId: TypeId<"sending_domain">,
  values: {
    status: "pending" | "verified" | "failed";
    verifiedAt: Date | null;
    failureReason: string | null;
    failingSince?: Date | null;
    dnsRecords: SendingDomainDnsRecord[];
    provider: "ses" | "dns_only";
    providerRegion: string | null;
    now: Date;
  },
  eventPayload: Record<string, string>,
) {
  await withQuillsSystemWorkspace(workspaceId, async (db) => {
    await db
      .update(emailSendingDomains)
      .set({
        status: values.status,
        verifiedAt: values.verifiedAt,
        failureReason: values.failureReason,
        ...(values.failingSince !== undefined
          ? { failingSince: values.failingSince }
          : {}),
        dnsRecords: values.dnsRecords,
        provider: values.provider,
        providerRegion: values.providerRegion,
        lastCheckedAt: values.now,
        updatedAt: values.now,
      })
      .where(eq(emailSendingDomains.id, rowId));
    await recordQuillsChange(db, null, {
      type: "sending_domain.checked",
      entityType: "sending_domain",
      entityId: rowId,
      payload: eventPayload,
    });
  });
}

async function persistSendingDomainResult(
  workspaceId: string,
  row: typeof emailSendingDomains.$inferSelect,
  params: {
    next: ReturnType<typeof nextDomainStatus>;
    records: SendingDomainDnsRecord[];
    provider: "ses" | "dns_only";
    providerRegion: string | null;
    now: Date;
  },
) {
  const { next, records, provider, providerRegion, now } = params;
  try {
    await writeDomainOutcome(
      workspaceId,
      row.id,
      {
        status: next.status,
        verifiedAt: next.verifiedAt,
        failureReason: next.failureReason,
        failingSince: next.failingSince,
        dnsRecords: records,
        provider,
        providerRegion,
        now,
      },
      { status: next.status, provider },
    );
  } catch (error) {
    const code =
      (error as { code?: string; cause?: { code?: string } }).cause?.code ??
      (error as { code?: string }).code;
    if (code !== "23505") throw error;
    await writeDomainOutcome(
      workspaceId,
      row.id,
      {
        status: "failed",
        verifiedAt: null,
        failureReason: "claimed_elsewhere",
        dnsRecords: records,
        provider,
        providerRegion,
        now,
      },
      { status: "failed", provider, reason: "claimed_elsewhere" },
    );
  }
}

/** Verify one sending domain outside DB transactions, then persist status & emit audit event. */
export async function runSendingDomainCheck(
  workspaceId: string,
  sendingDomainId: TypeId<"sending_domain">,
  customDns?: DnsLookupAdapter,
) {
  const row = await withQuillsSystemWorkspace(workspaceId, async (db) => {
    const [found] = await db
      .select()
      .from(emailSendingDomains)
      .where(eq(emailSendingDomains.id, sendingDomainId))
      .limit(1);
    return found ?? null;
  });
  if (!row) return;

  const { provider, providerRegion, verification } =
    await performDomainVerification(row, customDns);
  const now = new Date();
  const hasDkimRecord = verification.records.some((r) => r.purpose === "dkim");
  const hasSpfRecord = verification.records.some(
    (r) => r.purpose === "mail-from",
  );
  const passedAll =
    verification.ownershipFound &&
    verification.allFound &&
    hasDkimRecord &&
    hasSpfRecord;
  const next = nextDomainStatus(
    row,
    passedAll,
    verification.anyUnanswered,
    hasDkimRecord,
    now,
  );
  await persistSendingDomainResult(workspaceId, row, {
    next,
    records: verification.records,
    provider,
    providerRegion,
    now,
  });
}

/** Sweep pending & 24h re-check verified sending domains into quills.domain_check (10m dedupe). */
export async function queueDueSendingDomainChecks(db: Database) {
  const now = new Date();
  const tenMinAgo = new Date(now.getTime() - TEN_MINUTES_MS);
  const dayAgo = new Date(now.getTime() - DEMOTION_WINDOW_MS);
  const due = await db
    .select({ id: emailSendingDomains.id })
    .from(emailSendingDomains)
    .where(
      or(
        and(
          eq(emailSendingDomains.status, "pending"),
          isNotNull(emailSendingDomains.autoCheckUntil),
          gt(emailSendingDomains.autoCheckUntil, now),
          or(
            isNull(emailSendingDomains.lastCheckedAt),
            lte(emailSendingDomains.lastCheckedAt, tenMinAgo),
          ),
        ),
        and(
          eq(emailSendingDomains.status, "verified"),
          or(
            isNull(emailSendingDomains.lastCheckedAt),
            lte(emailSendingDomains.lastCheckedAt, dayAgo),
          ),
        ),
      ),
    )
    .limit(20);
  if (due.length === 0) return 0;
  const bucket = Math.floor(now.getTime() / TEN_MINUTES_MS);
  await enqueueQuillsJobs(
    db,
    due.map((row) => ({
      queue: "quills.domain_check" as const,
      dedupeKey: `sending-domain:${row.id}:${bucket}`,
      payload: { sendingDomainId: row.id },
      maxAttempts: 3,
    })),
  );
  return due.length;
}
