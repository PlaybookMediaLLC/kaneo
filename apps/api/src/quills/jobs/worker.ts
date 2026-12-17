import * as Sentry from "@sentry/node";
import { and, eq, isNull, sql } from "drizzle-orm";
import { ZodError } from "zod";
import type {
  ConversationId,
  ConversationMessageId,
  PostCommentId,
  PostId,
  PrincipalId,
  TicketId,
} from "@kaneo/ids";
import db from "../../database";
import { withQuillsSystemWorkspace } from "../../database/quills/client";
import { principal } from "../../database/quills/schema/auth";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { events, workspaceEventSeq } from "../../database/quills/schema/events";
import { itemShares } from "../../database/quills/schema/item-shares";
import type { JobQueueRow } from "../../database/quills/schema/job-queue";
import { postComments } from "../../database/quills/schema/posts";
import {
  workspaceRoleTable,
  workspaceUserTable,
  userTable,
} from "../../database/schema";
import { rolesAllow } from "../../utils/role-permissions";
import { emitOtelLog, safeErrorType, withSpan } from "../../otel";
import { splitRoles } from "../../utils/split-roles";
import { broadcastToUserAndWait, revokeItemShare } from "../../ws";
import { subscribeToEvent } from "../../events";
import {
  projectQuillsEventToAdminAudit,
  type QuillsAuditProjectionActorInfo,
} from "./admin-audit-projection";
import { fanOut } from "./fanout";
import { resolvePrivateEventRecipients } from "./private-recipients";
import { deliverCustomerChange } from "./handlers/customer-stream";
import { fanOutIntegrations, runIntegrationJob } from "./handlers/integration";
import { runAiJob } from "./handlers/ai";
import { runDomainCheckJob } from "./handlers/domain-check";
import { runGitHubCommentJob } from "./handlers/github-comment";
import { runSocialDeliveryJob } from "./handlers/social-delivery-job";
import { runDigestJob } from "./handlers/digest";
import { runMailJob } from "./handlers/mail";
import { runNotificationJob } from "./handlers/notification";
import { runWebhookJob } from "./handlers/webhook";
import { runTransferJob } from "./handlers/transfer";
import { runQuillsSweeps } from "./handlers/sweeps";
import { runWipeJob } from "./handlers/wipe";
import { runWorkflowJob } from "./handlers/workflow";
import { runScheduledSendJob } from "./handlers/scheduled-send";
import { runCrmNoteJob } from "../integrations/crm-notes";
import {
  handOffColumnFinality,
  handOffTaskStatus,
  runTaskSyncJob,
} from "../integrations/task-sync-job";
import { runTaskRuleJob } from "../integrations/task-rule-job";
import { runQuillsToTaskJob } from "../links/quills-to-task-job";
import { runLinkReconcile } from "./handlers/link-reconcile";
import { runMailboxBackgroundDrain } from "./background-drain";
import { runUpdateMailPage } from "./handlers/update-mail";
import { runMailboxStateJob } from "./handlers/mailbox-state-sync";
import {
  claimFrom,
  enqueueQuillsEvent,
  finishQuillsJob,
  eventPayloadSchema,
  QUILLS_QUEUES,
  type QuillsQueue,
} from "./queue";
import { registerQuillsWaker } from "./wake-hook";

/** Delivery handlers. Each validates its payload and finishes its own job. */
const handlers: Record<
  Exclude<QuillsQueue, "quills.event">,
  (workspaceId: string, job: JobQueueRow) => Promise<unknown>
> = {
  // Integration deliveries and GitHub inbox comments share this queue until a quills.integration queue
  // is runnable (integrations/ROUTES.md). A webhook job names its webhook; a CRM note job names `crm`.
  "quills.webhook": (workspaceId, job) =>
    "operationId" in (job.payload as object)
      ? runIntegrationJob(workspaceId, job)
      : "webhookId" in (job.payload as object)
        ? runWebhookJob(workspaceId, job)
        : "crm" in (job.payload as object)
          ? runCrmNoteJob(workspaceId, job)
          : "social" in (job.payload as object)
            ? runSocialDeliveryJob(workspaceId, job)
            : runGitHubCommentJob(workspaceId, job),
  // The weekly digest (handlers/digest.ts), update mail pages (handlers/update-mail.ts), and
  // connected-mailbox state/draft sync jobs (handlers/mailbox-state-sync.ts) share quills.mail.
  "quills.mail": (workspaceId, job) => {
    const payload = job.payload as object;
    if ("mailboxStateSync" in payload || "mailboxDraftDelete" in payload) {
      return runMailboxStateJob(workspaceId, job);
    }
    if ("digest" in payload) return runDigestJob(workspaceId, job);
    if ("updateMail" in payload) return runUpdateMailPage(workspaceId, job);
    return runMailJob(workspaceId, job);
  },
  "quills.notification": runNotificationJob,
  "quills.domain_check": runDomainCheckJob,
  "quills.wipe": runWipeJob,
  "quills.transfer": runTransferJob,
  // A task-sync job (RFC 0003, D12 / #297) names its Kaneo task; quillsToTask pushes back to Kaneo;
  // a board task rule job (RFC 0005) names its rule; a scheduled/undo-send reply (#323) names `scheduledMessageId`.
  "quills.workflow": (workspaceId, job) =>
    "scheduledMessageId" in (job.payload as object)
      ? runScheduledSendJob(workspaceId, job)
      : "quillsToTask" in (job.payload as object)
        ? runQuillsToTaskJob(workspaceId, job)
        : "taskId" in (job.payload as object)
          ? runTaskSyncJob(workspaceId, job)
          : "rule" in (job.payload as object)
            ? runTaskRuleJob(workspaceId, job)
            : runWorkflowJob(workspaceId, job),
  "quills.ai": runAiJob,
};

// Task sync (RFC 0003, D12 / #297): the Kaneo paths that change a task's status publish this event after
// their commit (task controllers, bulk updates and the GitHub, GitLab and Gitea webhooks).
void subscribeToEvent("task.status_changed", handOffTaskStatus);
// A move to another project can put the task in a done column without a status change event.
void subscribeToEvent("task.moved", handOffTaskStatus);
// Toggling column.is_final re-evaluates linked posts & tickets for tasks in that column (#297).
void subscribeToEvent("column.finality_changed", handOffColumnFinality);

export type QuillsChangeMeta = {
  entityType?: string;
  entityId?: string;
  eventType?: string;
};

async function resolveSharedItemCondition(
  tx: Parameters<Parameters<typeof withQuillsSystemWorkspace>[1]>[0],
  meta: QuillsChangeMeta,
) {
  if (!meta.entityId) return null;
  if (meta.entityType === "post") {
    return eq(itemShares.postId, meta.entityId as PostId);
  }
  if (meta.entityType === "ticket") {
    return eq(itemShares.ticketId, meta.entityId as TicketId);
  }
  if (meta.entityType === "conversation") {
    return eq(itemShares.conversationId, meta.entityId as ConversationId);
  }
  if (meta.entityType === "comment") {
    const [comment] = await tx
      .select({ postId: postComments.postId })
      .from(postComments)
      .where(eq(postComments.id, meta.entityId as PostCommentId))
      .limit(1);
    return comment ? eq(itemShares.postId, comment.postId) : null;
  }
  if (meta.entityType === "conversation_message") {
    const [msg] = await tx
      .select({
        conversationId: conversationMessages.conversationId,
        ticketId: conversationMessages.ticketId,
      })
      .from(conversationMessages)
      .where(
        eq(conversationMessages.id, meta.entityId as ConversationMessageId),
      )
      .limit(1);
    if (msg?.conversationId) {
      return eq(itemShares.conversationId, msg.conversationId);
    }
    if (msg?.ticketId) {
      return eq(itemShares.ticketId, msg.ticketId);
    }
  }
  return null;
}

async function sharedItemRecipientIds(
  workspaceId: string,
  meta?: QuillsChangeMeta,
): Promise<string[]> {
  if (!meta?.entityId || !meta.entityType) return [];
  if (
    meta.entityType !== "post" &&
    meta.entityType !== "ticket" &&
    meta.entityType !== "conversation" &&
    meta.entityType !== "comment" &&
    meta.entityType !== "conversation_message"
  ) {
    return [];
  }
  return withQuillsSystemWorkspace(workspaceId, async (tx) => {
    const cond = await resolveSharedItemCondition(tx, meta);
    if (!cond) return [];
    const rows = await tx
      .select({ kaneoUserId: itemShares.kaneoUserId })
      .from(itemShares)
      .where(cond);
    return rows.map((row) => row.kaneoUserId);
  });
}

async function resolveActorInfo(
  kaneoUserId: string | null,
): Promise<QuillsAuditProjectionActorInfo | undefined> {
  if (!kaneoUserId) return undefined;
  const [user] = await db
    .select({ id: userTable.id, name: userTable.name, email: userTable.email })
    .from(userTable)
    .where(eq(userTable.id, kaneoUserId))
    .limit(1);
  if (!user) return { userId: kaneoUserId };
  return { userId: user.id, name: user.name, email: user.email };
}

async function resolveQuillsChangeRecipients(
  workspaceId: string,
  eventId: string,
  meta?: QuillsChangeMeta,
) {
  const [members, storedRoles, sharedUserIds, privateTarget] =
    await Promise.all([
      db
        .select({
          userId: workspaceUserTable.userId,
          role: workspaceUserTable.role,
        })
        .from(workspaceUserTable)
        .innerJoin(userTable, eq(userTable.id, workspaceUserTable.userId))
        .where(
          and(
            eq(workspaceUserTable.workspaceId, workspaceId),
            sql`coalesce(${userTable.banned},false)=false`,
          ),
        ),
      db
        .select({
          role: workspaceRoleTable.role,
          permission: workspaceRoleTable.permission,
        })
        .from(workspaceRoleTable)
        .where(eq(workspaceRoleTable.workspaceId, workspaceId)),
      sharedItemRecipientIds(workspaceId, meta),
      resolvePrivateEventRecipients(workspaceId, eventId),
    ]);
  const isPrivate = privateTarget.kind === "private";
  const sharedSet = new Set(sharedUserIds);
  const userIds = members
    .filter((member) => {
      // Private mailbox conversations reach only their owner, shares and just-revoked users (#301).
      if (
        isPrivate &&
        !privateTarget.authorizedUserIds.has(member.userId) &&
        !privateTarget.revokedUserIds.has(member.userId)
      ) {
        return false;
      }
      const roles = splitRoles(member.role);
      if (
        rolesAllow(roles, storedRoles, {
          workspace: ["read"],
          quills: ["read"],
        })
      ) {
        return true;
      }
      // Limited collaborators hear only about items shared with them (#94).
      return (
        sharedSet.has(member.userId) &&
        rolesAllow(roles, storedRoles, { shared_item: ["read"] })
      );
    })
    .map((member) => member.userId);
  return { userIds, privateTarget };
}

async function broadcastQuillsChangeToUsers(args: {
  workspaceId: string;
  eventId: string;
  userIds: readonly string[];
  privateTarget: Awaited<ReturnType<typeof resolvePrivateEventRecipients>>;
  meta?: QuillsChangeMeta;
}) {
  const { workspaceId, eventId, userIds, privateTarget, meta } = args;
  const isPrivate = privateTarget.kind === "private";
  const BATCH = 20;
  for (let i = 0; i < userIds.length; i += BATCH) {
    await Promise.all(
      userIds.slice(i, i + BATCH).map((userId) => {
        const isRevoked = isPrivate && privateTarget.revokedUserIds.has(userId);
        // Only send eventType: "conversation.share_revoked" to revoked users so the owner
        // and remaining shared teammates keep their open thread and local drafts intact.
        const eventType =
          meta?.eventType === "conversation.share_revoked" && !isRevoked
            ? undefined
            : meta?.eventType;
        return broadcastToUserAndWait(userId, {
          type: "QUILLS_CHANGED",
          workspaceId,
          eventId,
          ...(meta?.entityType ? { entityType: meta.entityType } : {}),
          ...(eventType ? { eventType } : {}),
        });
      }),
    );
  }
}

async function maybeRevokeItemShareEvent(
  workspaceId: string,
  event: { type: string; payload: unknown },
): Promise<void> {
  if (event.type !== "item_share.revoked") return;
  const evPayload = (event.payload ?? {}) as Record<string, unknown>;
  if (
    typeof evPayload.targetUserId !== "string" ||
    typeof evPayload.targetId !== "string"
  ) {
    return;
  }
  const targetType = evPayload.targetType;
  if (
    targetType !== "post" &&
    targetType !== "ticket" &&
    targetType !== "conversation"
  ) {
    return;
  }
  await revokeItemShare(
    evPayload.targetUserId,
    workspaceId,
    targetType,
    evPayload.targetId,
  );
}

export async function deliverQuillsChange(
  workspaceId: string,
  eventId: string,
  meta?: QuillsChangeMeta,
) {
  const { userIds, privateTarget } = await resolveQuillsChangeRecipients(
    workspaceId,
    eventId,
    meta,
  );
  // Only invalidate caches: no feature data or credentials cross this channel.
  await broadcastQuillsChangeToUsers({
    workspaceId,
    eventId,
    userIds,
    privateTarget,
    meta,
  });
  // Private mailbox conversations never push customer stream updates (#301).
  if (privateTarget.kind !== "private") {
    await deliverCustomerChange(workspaceId, eventId);
  }
}
/**
 * Post-commit single-writer sequencer (#297): assigns contiguous per-workspace `events.seq`
 * values in `ORDER BY id ASC` under a workspace advisory lock, keeping API mutation transactions
 * completely lock-free and replay provably gap-free across MVCC commit reordering.
 */
export async function assignWorkspaceEventSeq(
  workspaceId: string,
): Promise<number> {
  return withQuillsSystemWorkspace(workspaceId, async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('quills_event_seq'), hashtext(${workspaceId}))`,
    );
    const [counter] = await tx
      .insert(workspaceEventSeq)
      .values({ workspaceId, lastSeq: 0n })
      .onConflictDoNothing()
      .returning({ lastSeq: workspaceEventSeq.lastSeq });
    const current =
      counter ??
      (
        await tx
          .select({ lastSeq: workspaceEventSeq.lastSeq })
          .from(workspaceEventSeq)
          .where(eq(workspaceEventSeq.workspaceId, workspaceId))
          .limit(1)
      )[0];
    const baseSeq = current?.lastSeq ?? 0n;
    const assigned = await tx.execute<{ max_seq: string | null; cnt: string }>(
      sql`WITH batch AS (
        SELECT id, (${baseSeq}::bigint + row_number() OVER (ORDER BY id ASC)) AS next_seq
        FROM quills.events
        WHERE workspace_id = ${workspaceId} AND seq IS NULL
        ORDER BY id ASC
        LIMIT 500
      ), updated AS (
        UPDATE quills.events e
        SET seq = b.next_seq
        FROM batch b
        WHERE e.workspace_id = ${workspaceId} AND e.id = b.id
        RETURNING e.seq
      )
      SELECT max(seq)::text AS max_seq, count(*)::text AS cnt FROM updated`,
    );
    const count = Number(assigned.rows[0]?.cnt ?? 0);
    const maxSeq = assigned.rows[0]?.max_seq;
    if (count > 0 && maxSeq) {
      await tx
        .update(workspaceEventSeq)
        .set({ lastSeq: BigInt(maxSeq), updatedAt: new Date() })
        .where(eq(workspaceEventSeq.workspaceId, workspaceId));
    }
    return count;
  });
}

// Enqueue before broadcast so a WebSocket or Redis outage cannot lose deliveries.
// Both fan-outs deduplicate by event ID if delivery needs to retry.
async function enqueueDeliveries(
  workspaceId: string,
  event: Pick<typeof events.$inferSelect, "eventId" | "type">,
) {
  await fanOut(workspaceId, event.eventId);
  // The turn job is committed. Wake the existing background queue without blocking delivery.
  if (autoWakeEnabled && event.type === "assistant.turn_requested")
    drainBackgroundQueue("quills.ai", [workspaceId]);
  await fanOutIntegrations(workspaceId, event.eventId);
}

export async function drainQuillsWorkspace(
  workspaceId: string,
  deliver = deliverQuillsChange,
  queues: readonly QuillsQueue[] = QUILLS_QUEUES,
) {
  if (queues.includes("quills.event")) {
    await assignWorkspaceEventSeq(workspaceId);
    await withQuillsSystemWorkspace(workspaceId, async (tx) => {
      const pending = await tx
        .select({ eventId: events.eventId })
        .from(events)
        .where(
          and(
            isNull(events.publishedAt),
            sql`NOT EXISTS (SELECT 1 FROM quills.job_queue j WHERE j.queue='quills.event' AND j.dedupe_key=${events.eventId})`,
          ),
        )
        .orderBy(events.id)
        .limit(100);
      for (const event of pending) await enqueueQuillsEvent(tx, event.eventId);
    });
  }
  let processed = 0,
    failed = 0,
    needsReap = true;
  const deadline = Date.now() + 10000;
  // ponytail: up to 50 jobs per pass inside the 10-second budget; fan-out of large audiences drains over several passes.
  for (let i = 0; i < 50 && Date.now() < deadline; i++) {
    const job = await withQuillsSystemWorkspace(
      workspaceId,
      claimFrom(queues, { reapExpired: needsReap }),
    );
    needsReap = false;
    if (!job) break;
    try {
      if (job.queue !== "quills.event") {
        await handlers[job.queue as keyof typeof handlers](workspaceId, job);
        processed++;
        continue;
      }
      const payload = eventPayloadSchema.parse(job.payload);
      const loaded = await withQuillsSystemWorkspace(
        workspaceId,
        async (tx) => {
          const [ev] = await tx
            .select({
              id: events.id,
              eventId: events.eventId,
              publishedAt: events.publishedAt,
              type: events.type,
              entityType: events.entityType,
              entityId: events.entityId,
              actorId: events.actorId,
              actorType: events.actorType,
              payload: events.payload,
              context: events.context,
              occurredAt: events.occurredAt,
            })
            .from(events)
            .where(eq(events.eventId, payload.eventId));
          if (!ev) return null;
          let actorKaneoUserId: string | null = null;
          if (ev.actorId && ev.actorType === "user") {
            const [p] = await tx
              .select({ kaneoUserId: principal.kaneoUserId })
              .from(principal)
              .where(eq(principal.id, ev.actorId as PrincipalId))
              .limit(1);
            actorKaneoUserId = p?.kaneoUserId ?? null;
          }
          return { event: ev, actorKaneoUserId };
        },
      );
      if (!loaded) throw new Error("Outbox event missing");
      const { event, actorKaneoUserId } = loaded;
      if (!event.publishedAt) {
        // Project into public.admin_audit_log idempotently via sourceEventId (#126).
        const actorInfo = await resolveActorInfo(actorKaneoUserId);
        await projectQuillsEventToAdminAudit(
          workspaceId,
          {
            eventId: event.eventId,
            type: event.type,
            entityType: event.entityType,
            entityId: event.entityId,
            actorId: event.actorId,
            actorType: event.actorType,
            payload: (event.payload ?? {}) as Record<string, unknown>,
            context: (event.context ?? {}) as Record<string, unknown>,
            occurredAt: event.occurredAt,
          },
          actorInfo,
        );
        await maybeRevokeItemShareEvent(workspaceId, event);
        await enqueueDeliveries(workspaceId, event);
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([
            deliver(workspaceId, payload.eventId, {
              entityType: event.entityType,
              entityId: event.entityId,
              eventType: event.type,
            }),
            new Promise<never>((_, reject) => {
              timer = setTimeout(
                () => reject(new Error("Broadcast timeout")),
                30000,
              );
            }),
          ]);
        } finally {
          clearTimeout(timer);
        }
      }
      await withQuillsSystemWorkspace(workspaceId, async (tx) => {
        await finishQuillsJob(tx, job.id, job.leaseToken!);
        await tx
          .update(events)
          .set({ publishedAt: new Date() })
          .where(eq(events.id, event.id));
      });
      processed++;
    } catch (error) {
      failed++;
      needsReap = true;
      try {
        // A payload that fails validation never passes on a retry.
        await withQuillsSystemWorkspace(workspaceId, (tx) =>
          finishQuillsJob(
            tx,
            job.id,
            job.leaseToken!,
            error instanceof ZodError
              ? "Invalid job payload"
              : job.queue === "quills.event"
                ? "Albus event delivery failed"
                : `${job.queue} failed`,
            error instanceof ZodError,
          ),
        );
      } catch {
        /* A replacement worker owns an expired lease. */
      }
    }
  }
  return { processed, failed, degraded: failed > 0 };
}
/** Delivery queues: excludes long-running AI provider calls and full-workspace wipes so neither stalls live events. */
const DELIVERY = QUILLS_QUEUES.filter(
  (queue) => queue !== "quills.ai" && queue !== "quills.wipe",
);
const FAST_WAKE_QUEUES: readonly QuillsQueue[] = [
  "quills.event",
  "quills.workflow",
];
const MAX_CONCURRENT_WAKES = 4;
const MAX_DELAYED_WAKE_MS = 35_000;
let autoWakeEnabled = false;
const wakeTimers = new Map<string, ReturnType<typeof setTimeout>>();
const delayedWakeTimers = new Set<ReturnType<typeof setTimeout>>();
const inFlightWakes = new Set<string>();
const rewakePending = new Set<string>();
const backgroundDrains = new Map<
  "quills.ai" | "quills.wipe",
  { running: boolean; pending: Set<string> }
>();

/** Enables post-commit in-process event wakes when the API scheduler is running. */
export function enableQuillsAutoWake(): void {
  autoWakeEnabled = true;
  registerQuillsWaker(scheduleQuillsWake);
}

/** Disables post-commit wakes and cancels pending timers during graceful shutdown. */
export function disableQuillsAutoWake(): void {
  autoWakeEnabled = false;
  registerQuillsWaker(null);
  for (const timer of wakeTimers.values()) clearTimeout(timer);
  wakeTimers.clear();
  for (const timer of delayedWakeTimers) clearTimeout(timer);
  delayedWakeTimers.clear();
  rewakePending.clear();
}

function reportWorkerError(
  scope: string,
  error: unknown,
  workspaceId?: string,
) {
  console.error(`Quills worker ${scope} error:`, error);
  emitOtelLog("error", "quills.worker.error", {
    scope,
    workspace_id: workspaceId,
    error_type: safeErrorType(error),
  });
  Sentry.captureException(error, {
    tags: { area: "quills-worker", scope },
    ...(workspaceId ? { extra: { workspaceId } } : {}),
  });
}

function startWakeDrain(workspaceId: string): void {
  if (!autoWakeEnabled) return;
  if (
    inFlightWakes.has(workspaceId) ||
    inFlightWakes.size >= MAX_CONCURRENT_WAKES
  ) {
    rewakePending.add(workspaceId);
    return;
  }
  inFlightWakes.add(workspaceId);
  void withSpan(
    "quills.worker.wake_drain",
    { "albus.workspace_id": workspaceId },
    () =>
      drainQuillsWorkspace(workspaceId, deliverQuillsChange, FAST_WAKE_QUEUES),
  )
    .catch((error) => {
      reportWorkerError("fast-wake", error, workspaceId);
    })
    .finally(() => {
      inFlightWakes.delete(workspaceId);
      if (!autoWakeEnabled) return;
      if (rewakePending.delete(workspaceId)) {
        scheduleQuillsWake(workspaceId);
      } else if (rewakePending.size > 0) {
        const next = rewakePending.values().next().value;
        if (next) {
          rewakePending.delete(next);
          startWakeDrain(next);
        }
      }
    });
}

/**
 * Schedules a fast debounced drain of `quills.event` / `quills.workflow` after a mutation commits,
 * cutting realtime latency from up to 10s down to ~50ms while bounding in-flight concurrency.
 * An optional `delayMs` (up to 35s) schedules an additional wake right when a short undo-send window ends.
 */
function scheduleQuillsWake(workspaceId: string, delayMs?: number): void {
  if (!autoWakeEnabled || !workspaceId) return;
  if (delayMs && delayMs > 50 && delayMs <= MAX_DELAYED_WAKE_MS) {
    const delayed = setTimeout(() => {
      delayedWakeTimers.delete(delayed);
      startWakeDrain(workspaceId);
    }, delayMs + 100);
    delayed.unref?.();
    delayedWakeTimers.add(delayed);
    return;
  }
  if (inFlightWakes.has(workspaceId)) {
    rewakePending.add(workspaceId);
    return;
  }
  if (wakeTimers.has(workspaceId)) return;
  const timer = setTimeout(() => {
    wakeTimers.delete(workspaceId);
    startWakeDrain(workspaceId);
  }, 50);
  timer.unref?.();
  wakeTimers.set(workspaceId, timer);
}

/**
 * Drains a long-running background queue (`quills.ai` or `quills.wipe`) across runnable
 * workspaces, accumulating newly discovered workspaces while busy so later pages never starve.
 */
function drainBackgroundQueue(
  queue: "quills.ai" | "quills.wipe",
  workspaceIds: readonly string[],
) {
  if (!workspaceIds.length) return;
  let state = backgroundDrains.get(queue);
  if (!state) {
    state = { running: false, pending: new Set() };
    backgroundDrains.set(queue, state);
  }
  for (const id of workspaceIds) state.pending.add(id);
  if (state.running) return;
  state.running = true;
  void (async () => {
    try {
      while (state.pending.size > 0) {
        const workspaceId = state.pending.values().next().value!;
        state.pending.delete(workspaceId);
        await drainQuillsWorkspace(workspaceId, deliverQuillsChange, [
          queue,
        ]).catch((error) => {
          reportWorkerError(queue, error, workspaceId);
        });
      }
    } finally {
      state.running = false;
    }
  })();
}
let mailboxDrainRunning = false;
function triggerMailboxBackgroundDrain() {
  if (mailboxDrainRunning) return;
  mailboxDrainRunning = true;
  void runMailboxBackgroundDrain()
    .catch((error) => {
      reportWorkerError("mailbox-poll", error);
    })
    .finally(() => {
      mailboxDrainRunning = false;
    });
}
let cursor = "";
let pass: Promise<{ degraded: boolean }> | undefined;
/**
 * One pass over runnable workspaces. The scheduler and the internal job waker share a pass that is
 * already running, so passes never overlap on this instance or race on the cursor.
 */
export function runQuillsJobs() {
  pass ??= runPass().finally(() => {
    pass = undefined;
  });
  return pass;
}
async function runPass() {
  // Mailbox polling runs on its own isolated drainer (concurrency 4) outside DELIVERY (#301).
  triggerMailboxBackgroundDrain();
  const page = await db.execute<{ workspaceId: string }>(
    sql`SELECT quills.runnable_workspaces(${cursor}) AS "workspaceId"`,
  );
  if (!page.rows.length) {
    cursor = "";
    return { degraded: false };
  }
  const workspaceIds = page.rows.map((row) => row.workspaceId);
  drainBackgroundQueue("quills.ai", workspaceIds);
  drainBackgroundQueue("quills.wipe", workspaceIds);
  let degraded = false;
  const deadline = Date.now() + 10000;
  for (const row of page.rows) {
    if (Date.now() >= deadline) break;
    try {
      // Timed work first (snooze wakes, scheduled publishes, maintenance bounds): it can queue jobs.
      degraded = (await runQuillsSweeps(row.workspaceId)).degraded || degraded;
      // Out-of-tx task-link reconciliation (#297): reads platformDb outside any Quills tx.
      await runLinkReconcile(row.workspaceId);
      degraded =
        (
          await drainQuillsWorkspace(
            row.workspaceId,
            deliverQuillsChange,
            DELIVERY,
          )
        ).degraded || degraded;
    } catch (error) {
      reportWorkerError("workspace-pass", error, row.workspaceId);
      degraded = true;
    }
    cursor = row.workspaceId;
  }
  return { degraded };
}
