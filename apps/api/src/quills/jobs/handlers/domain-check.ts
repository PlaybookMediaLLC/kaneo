import { Resolver } from "node:dns/promises";
import { and, eq } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { z } from "zod";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { channelAccounts } from "../../../database/quills/schema/channel-accounts";
import {
  customDomains,
  legacyVerificationRecordName,
  verificationRecordName,
} from "../../../database/quills/schema/custom-domains";
import type { JobQueueRow } from "../../../database/quills/schema/job-queue";
import { clearWidgetHostCache } from "../../../utils/widget-host-cache";
import { recordQuillsChange } from "../../events";
import { loadEvent } from "../fanout";
import { eventPayloadSchema, finishQuillsJob } from "../queue";
import { runSendingDomainCheck } from "./sending-domain-check";

type Outcome = "verified" | "missing" | "unanswered";

/** A missing name or record is an answer. A timeout or server failure says nothing about the domain. */
const ANSWERED = new Set(["ENOTFOUND", "ENODATA"]);
const SENDING_DOMAIN_EVENTS = new Set([
  "sending_domain.created",
  "sending_domain.checks_restarted",
  "channel_account.sending_address_saved",
]);
const sendingDomainPayloadSchema = z
  .object({ sendingDomainId: z.string().min(1).max(200) })
  .strict();

/** Looks up the TXT record that proves control of `domain`, for at most five seconds. */
export async function checkVerificationRecord(
  domain: string,
  value: string,
): Promise<Outcome> {
  const resolver = new Resolver({ timeout: 2000, tries: 2 });
  const timer = setTimeout(() => resolver.cancel(), 5000);
  const lookup = async (name: string): Promise<Outcome> => {
    try {
      const records = await resolver.resolveTxt(name);
      return records.some((chunks) => chunks.join("") === value)
        ? "verified"
        : "missing";
    } catch (error) {
      return ANSWERED.has((error as NodeJS.ErrnoException).code ?? "")
        ? "missing"
        : "unanswered";
    }
  };
  try {
    // Domains verified before the Albus rebrand still publish the legacy name.
    const outcomes = await Promise.all([
      lookup(verificationRecordName(domain)),
      lookup(legacyVerificationRecordName(domain)),
    ]);
    if (outcomes.includes("verified")) return "verified";
    return outcomes.includes("unanswered") ? "unanswered" : "missing";
  } finally {
    clearTimeout(timer);
  }
}

async function resolveSendingDomainTarget(
  workspaceId: string,
  job: JobQueueRow,
): Promise<TypeId<"sending_domain"> | undefined> {
  const direct = sendingDomainPayloadSchema.safeParse(job.payload);
  if (direct.success)
    return direct.data.sendingDomainId as TypeId<"sending_domain">;
  const parsed = eventPayloadSchema.safeParse(job.payload);
  if (!parsed.success) return undefined;
  return withQuillsSystemWorkspace(workspaceId, async (db) => {
    const event = await loadEvent(db, parsed.data.eventId);
    if (!event || !SENDING_DOMAIN_EVENTS.has(event.type)) return undefined;
    if (event.entityType === "sending_domain") {
      return event.entityId as TypeId<"sending_domain">;
    }
    const [account] = await db
      .select({ sendingDomainId: channelAccounts.sendingDomainId })
      .from(channelAccounts)
      .where(
        eq(channelAccounts.id, event.entityId as TypeId<"channel_account">),
      )
      .limit(1);
    return account?.sendingDomainId ?? undefined;
  });
}

/**
 * Checks the domain that the request named, only while this workspace still stores it.
 * A rerun repeats the same lookup and write, so a retry is safe.
 */
export async function runDomainCheckJob(workspaceId: string, job: JobQueueRow) {
  const sendingDomainId = await resolveSendingDomainTarget(workspaceId, job);
  if (sendingDomainId) {
    await runSendingDomainCheck(workspaceId, sendingDomainId);
    await withQuillsSystemWorkspace(workspaceId, (db) =>
      finishQuillsJob(db, job.id, job.leaseToken!),
    );
    return;
  }
  const { eventId } = eventPayloadSchema.parse(job.payload);
  const target = await withQuillsSystemWorkspace(workspaceId, async (db) => {
    const event = await loadEvent(db, eventId);
    const kind = (event?.payload as { kind?: unknown } | undefined)?.kind;
    if (
      event?.type !== "custom_domain.verification_requested" ||
      (kind !== "portal" && kind !== "help_center" && kind !== "widget")
    )
      return undefined;
    const [row] = await db
      .select({
        kind: customDomains.kind,
        domain: customDomains.domain,
        verificationValue: customDomains.verificationValue,
      })
      .from(customDomains)
      .where(
        and(
          eq(customDomains.kind, kind),
          eq(customDomains.domain, event.entityId),
        ),
      );
    return row;
  });
  // Outside a transaction, so a slow nameserver never holds a connection or a row lock.
  const outcome =
    target &&
    (await checkVerificationRecord(target.domain, target.verificationValue));
  let changedWidgetDomain: string | undefined;
  await withQuillsSystemWorkspace(workspaceId, async (db) => {
    if (target && outcome) {
      // The same claim only: a domain set again since the read has a new value and stays inactive.
      const [changed] = await db
        .update(customDomains)
        .set({
          checkedAt: new Date(),
          checkResult: outcome,
          // Only an answer takes a verification away.
          ...(outcome !== "unanswered" && {
            verifiedAt: outcome === "verified" ? new Date() : null,
          }),
        })
        .where(
          and(
            eq(customDomains.kind, target.kind),
            eq(customDomains.domain, target.domain),
            eq(customDomains.verificationValue, target.verificationValue),
          ),
        )
        .returning({ domain: customDomains.domain });
      if (changed) {
        if (target.kind === "widget") changedWidgetDomain = changed.domain;
        await recordQuillsChange(db, null, {
          type: "custom_domain.checked",
          entityType: "custom_domain",
          entityId: changed.domain,
          payload: { kind: target.kind, outcome },
        });
      }
    }
    await finishQuillsJob(db, job.id, job.leaseToken!);
  });
  if (changedWidgetDomain) clearWidgetHostCache(changedWidgetDomain);
}
