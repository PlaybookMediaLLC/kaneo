import type { EmailMailboxId } from "@kaneo/ids";
import { eq } from "drizzle-orm";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { principal } from "../../../database/quills/schema/auth";
import { emailMailboxes } from "../../../database/quills/schema/email-mailboxes";
import type { MailboxHealthMeta } from "../../../database/quills/types";
import { recordQuillsChange } from "../../events";
import {
  openMailboxCredentials,
  sealMailboxCredentials,
} from "../../framework/mailbox-crypto";
import {
  getMailboxAdapter,
  withFreshMailboxAuth,
} from "../../framework/mailbox-providers";
import {
  type MailboxCredentials,
  MailboxProviderError,
  type ProviderSyncBatch,
} from "../../framework/mailbox-providers/types";
import { memberUserIds } from "../../framework/platform-reads";
import {
  commitMailboxRawEmail,
  prepareMailboxRawEmail,
} from "../../inbound/mime-ingest";
import { applyProviderStateDeltas } from "./mailbox-sync-deltas";

const MAX_MESSAGES_PER_JOB = 25;
const JOB_BUDGET_MS = 20_000;
const BASE_POLL_INTERVAL_MS = 60_000;
const MAX_RUN_HISTORY = 10;
const MAX_POISON_ENTRIES = 50;

type MailboxRow = typeof emailMailboxes.$inferSelect;

async function isPrivateOwnerActiveMember(
  workspaceId: string,
  ownerPrincipalId: NonNullable<MailboxRow["ownerPrincipalId"]>,
): Promise<boolean> {
  const [owner] = await withQuillsSystemWorkspace(workspaceId, (tx) =>
    tx
      .select({ kaneoUserId: principal.kaneoUserId })
      .from(principal)
      .where(eq(principal.id, ownerPrincipalId))
      .limit(1),
  );
  if (!owner?.kaneoUserId) return false;
  const members = await memberUserIds(workspaceId);
  return members.includes(owner.kaneoUserId);
}

function mergeHealthMeta(
  prev: MailboxHealthMeta,
  args: {
    now: Date;
    ok: boolean;
    ingested: number;
    errorCode?: string;
    poison?: ReadonlyArray<{ externalMessageId: string; errorCode: string }>;
  },
): MailboxHealthMeta {
  const runs = [
    ...(prev.recentRuns ?? []),
    {
      at: args.now.toISOString(),
      ok: args.ok,
      ingested: args.ingested,
      ...(args.errorCode ? { errorCode: args.errorCode } : {}),
    },
  ].slice(-MAX_RUN_HISTORY);

  const poisonById = new Map(
    (prev.poisonMessages ?? []).map((p) => [p.externalMessageId, p]),
  );
  for (const entry of args.poison ?? []) {
    poisonById.set(entry.externalMessageId, {
      externalMessageId: entry.externalMessageId,
      errorCode: entry.errorCode,
      failedAt: args.now.toISOString(),
    });
  }
  return {
    recentRuns: runs,
    poisonMessages: [...poisonById.values()].slice(-MAX_POISON_ENTRIES),
  };
}

async function ingestSingleEnvelope(args: {
  workspaceId: string;
  row: MailboxRow;
  env: ProviderSyncBatch["messages"][number];
  trustedAuthIds: readonly string[];
  allowAuthservLess?: boolean;
}) {
  const { workspaceId, row, env, trustedAuthIds, allowAuthservLess } = args;
  const prepared = await prepareMailboxRawEmail(workspaceId, env.rawBytes!);
  return withQuillsSystemWorkspace(workspaceId, (tx) =>
    commitMailboxRawEmail(tx, {
      mailbox: {
        id: row.id,
        workspaceId,
        accountKind: row.accountKind,
        ownerPrincipalId: row.ownerPrincipalId,
        owningTeamId: row.owningTeamId,
        emailAddress: row.emailAddress,
        aiEnabled: row.aiEnabled,
        providerConfig: row.providerConfig,
      },
      prepared,
      externalMessageId: env.externalMessageId,
      externalThreadId: env.externalThreadId,
      folderRole: env.folderRole,
      isStarred: env.isStarred,
      isSnoozed: env.isSnoozed,
      trustedAuthIds,
      allowAuthservLess,
    }),
  );
}

async function ingestBatchOneByOne(opts: {
  workspaceId: string;
  row: MailboxRow;
  batch: ProviderSyncBatch;
  trustedAuthIds: readonly string[];
  allowAuthservLess?: boolean;
  deadline: number;
}) {
  let ingested = 0;
  let inboundCount = 0;
  let deadlineHit = false;
  const poison = [...(opts.batch.poisonMessages ?? [])];

  for (const env of opts.batch.messages) {
    if (Date.now() > opts.deadline) {
      deadlineHit = true;
      break;
    }
    if (!env.rawBytes || env.rawBytes.byteLength === 0) continue;
    try {
      const res = await ingestSingleEnvelope({ ...opts, env });
      if (res.status === "ingested") {
        ingested += 1;
        if (env.folderRole !== "sent") inboundCount += 1;
      }
    } catch (error) {
      const pgCode =
        (error as { code?: string; cause?: { code?: string } })?.code ??
        (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === "23505") continue;
      poison.push({
        externalMessageId: env.externalMessageId,
        errorCode: "mime_parse_failed",
      });
    }
  }
  return { ingested, inboundCount, poison, deadlineHit };
}

async function recordSyncFailure(
  workspaceId: string,
  row: MailboxRow,
  error: unknown,
  now: Date,
) {
  const provErr =
    error instanceof MailboxProviderError
      ? error
      : new MailboxProviderError("Unexpected sync error", {
          code: "network",
          recoverable: true,
        });
  const failures = row.consecutiveFailures + 1;
  const permanent = !provErr.recoverable;
  const backoffMs = permanent
    ? null
    : provErr.retryAfterSeconds
      ? provErr.retryAfterSeconds * 1000
      : Math.min(
          15 * 60_000,
          BASE_POLL_INTERVAL_MS * 2 ** Math.min(failures, 4),
        );

  await withQuillsSystemWorkspace(workspaceId, async (tx) => {
    await tx
      .update(emailMailboxes)
      .set({
        status: permanent ? "error" : failures >= 3 ? "degraded" : row.status,
        lastErrorCode: provErr.code,
        consecutiveFailures: failures,
        nextPollAt: backoffMs ? new Date(now.getTime() + backoffMs) : null,
        healthMeta: mergeHealthMeta(row.healthMeta, {
          now,
          ok: false,
          ingested: 0,
          errorCode: provErr.code,
        }),
        updatedAt: now,
      })
      .where(eq(emailMailboxes.id, row.id));

    if (permanent) {
      await recordQuillsChange(tx, null, {
        type: "mailbox.auth_error",
        entityType: "email_mailbox",
        entityId: row.id,
        payload: {
          mailboxId: row.id,
          errorCode: provErr.code,
          accountKind: row.accountKind,
        },
        ...(row.accountKind === "private"
          ? { context: { private: true } }
          : {}),
      });
    }
  });
}

async function loadRunnableMailbox(
  workspaceId: string,
  mailboxId: EmailMailboxId,
  now: Date,
): Promise<{ row: MailboxRow; credentials: MailboxCredentials } | null> {
  const [row] = await withQuillsSystemWorkspace(workspaceId, (tx) =>
    tx
      .select()
      .from(emailMailboxes)
      .where(eq(emailMailboxes.id, mailboxId))
      .limit(1),
  );
  if (!row || row.status === "disconnected" || !row.encryptedCredentials) {
    return null;
  }
  if (
    row.accountKind === "private" &&
    row.ownerPrincipalId &&
    !(await isPrivateOwnerActiveMember(workspaceId, row.ownerPrincipalId))
  ) {
    await withQuillsSystemWorkspace(workspaceId, (tx) =>
      tx
        .update(emailMailboxes)
        .set({
          status: "disconnected",
          encryptedCredentials: null,
          nextPollAt: null,
          disconnectedAt: now,
          updatedAt: now,
        })
        .where(eq(emailMailboxes.id, row.id)),
    );
    return null;
  }
  const opened = openMailboxCredentials<MailboxCredentials>(
    { workspaceId, mailboxId: row.id },
    row.encryptedCredentials,
  );
  if (!opened) return null;
  if (opened.needsReencrypt) {
    const resealed = sealMailboxCredentials(
      { workspaceId, mailboxId: row.id },
      opened.credentials,
    );
    await withQuillsSystemWorkspace(workspaceId, (tx) =>
      tx
        .update(emailMailboxes)
        .set({ encryptedCredentials: resealed, updatedAt: now })
        .where(eq(emailMailboxes.id, row.id)),
    );
  }
  return { row, credentials: opened.credentials };
}

async function persistSyncSuccess(args: {
  workspaceId: string;
  row: MailboxRow;
  batch: ProviderSyncBatch;
  ingested: number;
  inboundCount: number;
  poison: ReadonlyArray<{ externalMessageId: string; errorCode: string }>;
  deadlineHit: boolean;
  now: Date;
}) {
  const {
    workspaceId,
    row,
    batch,
    ingested,
    inboundCount,
    poison,
    deadlineHit,
    now,
  } = args;
  const nextPollAt = new Date(
    now.getTime() +
      (batch.hasMore || deadlineHit ? 5_000 : BASE_POLL_INTERVAL_MS),
  );
  const nextSyncStallAt = row.syncStallAlertMinutes
    ? new Date(now.getTime() + row.syncStallAlertMinutes * 60_000)
    : null;
  const nextNoInboundAt =
    inboundCount > 0 && row.noInboundAlertMinutes
      ? new Date(now.getTime() + row.noInboundAlertMinutes * 60_000)
      : row.noInboundAlertAt;

  await withQuillsSystemWorkspace(workspaceId, (tx) =>
    tx
      .update(emailMailboxes)
      .set({
        status: "active",
        syncCursor: deadlineHit ? row.syncCursor : batch.nextCursor,
        lastSyncedAt: now,
        ...(inboundCount > 0
          ? { lastInboundAt: now, noInboundAlertedAt: null }
          : {}),
        nextPollAt,
        syncStallAt: nextSyncStallAt,
        syncStallAlertedAt: null,
        noInboundAlertAt: nextNoInboundAt,
        lastErrorCode: null,
        consecutiveFailures: 0,
        healthMeta: mergeHealthMeta(row.healthMeta, {
          now,
          ok: true,
          ingested,
          poison,
        }),
        updatedAt: now,
      })
      .where(eq(emailMailboxes.id, row.id)),
  );
}

/**
 * Runs one bounded polling sync cycle (max 25 messages / 20s) for a single mailbox (#301).
 */
export async function runMailboxSyncForMailbox(
  workspaceId: string,
  mailboxId: EmailMailboxId,
): Promise<{ status: "synced" | "skipped" | "error"; ingested: number }> {
  const now = new Date();
  const loaded = await loadRunnableMailbox(workspaceId, mailboxId, now);
  if (!loaded) return { status: "skipped", ingested: 0 };

  const { row, credentials } = loaded;
  const adapter = getMailboxAdapter(row.provider);
  const deadline = Date.now() + JOB_BUDGET_MS;
  try {
    const batch = await withFreshMailboxAuth(
      {
        workspaceId,
        mailboxId: row.id,
        provider: row.provider,
        emailAddress: row.emailAddress,
        credentials,
        providerConfig: row.providerConfig,
        cursor: row.syncCursor,
        maxMessages: MAX_MESSAGES_PER_JOB,
        now,
      },
      (freshCtx) => adapter.syncDelta(freshCtx),
    );
    const { ingested, inboundCount, poison, deadlineHit } =
      await ingestBatchOneByOne({
        workspaceId,
        row,
        batch,
        trustedAuthIds: adapter.trustedAuthIds,
        allowAuthservLess: adapter.allowAuthservLess,
        deadline,
      });
    await applyProviderStateDeltas(workspaceId, row.id, batch.stateDeltas, now);
    await persistSyncSuccess({
      workspaceId,
      row,
      batch,
      ingested,
      inboundCount,
      poison,
      deadlineHit,
      now,
    });
    return { status: "synced", ingested };
  } catch (error) {
    await recordSyncFailure(workspaceId, row, error, now);
    return { status: "error", ingested: 0 };
  }
}
