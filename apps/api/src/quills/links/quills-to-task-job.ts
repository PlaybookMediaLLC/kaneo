import { toUuid } from "@kaneo/ids";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import {
  withQuillsSystemWorkspace,
  type Database,
} from "../../database/quills/client";
import { principal } from "../../database/quills/schema/auth";
import type { JobQueueRow } from "../../database/quills/schema/job-queue";
import {
  projectStatusMap,
  type ProjectStatusMapRow,
} from "../../database/quills/schema/project-status-map";
import {
  workItemLinks,
  type WorkItemLinkRow,
} from "../../database/quills/schema/work-item-links";
import {
  accessibleProjectIds,
  readColumnSlugById,
  readTaskSyncSnapshots,
  teammateHolds,
} from "../framework/platform-reads";
import { updateKaneoTaskStatus } from "../framework/platform-writes";
import type { DeliveryEvent } from "../jobs/fanout";
import { enqueueQuillsJob, finishQuillsJob } from "../jobs/queue";
import { normalizeNodeId } from "./node-ids";
import { recordSyncHops } from "./sync-ledger";

export const quillsToTaskPayloadSchema = z
  .object({
    quillsToTask: z.literal("1"),
    eventId: z.string().min(1).max(200),
    entityType: z.enum(["post", "ticket"]),
    entityId: z.string().min(1).max(200),
    statusId: z.string().min(1).max(200),
    principalId: z.string().min(1).max(200),
  })
  .strict();

type QuillsToTaskPayload = z.output<typeof quillsToTaskPayloadSchema>;

interface PlannedTaskMove {
  linkId: WorkItemLinkRow["id"];
  taskId: string;
  projectId: string;
  targetColumnId: string;
}

interface AppliedTaskMove {
  linkId: WorkItemLinkRow["id"];
  taskId: string;
  revision: bigint;
  columnId: string | null;
  status: string;
  isFinal: boolean;
}

/**
 * Fan-out hook called on `post.status_changed` and `ticket.status_changed`.
 * Only runs for direct teammate actions (never for `source: "task" | "integration" | "reconcile"`).
 */
export async function quillsToTaskDue(
  db: Database,
  event: DeliveryEvent,
): Promise<void> {
  if (
    (event.type !== "post.status_changed" &&
      event.type !== "ticket.status_changed") ||
    event.actorType !== "user" ||
    !event.actorId
  ) {
    return;
  }
  const payload = event.payload as Record<string, string | undefined>;
  if (payload.source || !payload.statusId) return;
  const entityType = event.type === "post.status_changed" ? "post" : "ticket";
  const canonicalId = normalizeNodeId(entityType, event.entityId);
  const [link] = await db
    .select({ id: workItemLinks.id })
    .from(workItemLinks)
    .where(
      and(
        eq(workItemLinks.sourceType, entityType),
        eq(workItemLinks.sourceId, canonicalId),
        eq(workItemLinks.targetType, "task"),
        inArray(workItemLinks.syncMode, ["push", "both"]),
      ),
    )
    .limit(1);
  if (!link) return;

  await enqueueQuillsJob(
    db,
    "quills.workflow",
    {
      quillsToTask: "1",
      eventId: event.eventId,
      entityType,
      entityId: event.entityId,
      statusId: payload.statusId,
      principalId: event.actorId,
    },
    `quills-to-task:${event.eventId}`,
    3,
  );
}

async function resolveOutboundPlan(
  workspaceId: string,
  payload: QuillsToTaskPayload,
) {
  const canonicalId = normalizeNodeId(payload.entityType, payload.entityId);
  return withQuillsSystemWorkspace(workspaceId, async (db) => {
    const [actorRow] = await db
      .select({ userId: principal.kaneoUserId })
      .from(principal)
      .where(eq(principal.id, payload.principalId as never))
      .limit(1);
    const links = await db
      .select()
      .from(workItemLinks)
      .where(
        and(
          eq(workItemLinks.sourceType, payload.entityType),
          eq(workItemLinks.sourceId, canonicalId),
          eq(workItemLinks.targetType, "task"),
          inArray(workItemLinks.syncMode, ["push", "both"]),
        ),
      )
      .limit(50);
    const maps = await db
      .select()
      .from(projectStatusMap)
      .where(
        and(
          inArray(projectStatusMap.syncDirection, ["quills_to_task", "both"]),
          payload.entityType === "post"
            ? eq(projectStatusMap.postStatusId, payload.statusId as never)
            : eq(projectStatusMap.ticketStatusId, payload.statusId as never),
        ),
      )
      .limit(100);
    return { userId: actorRow?.userId ?? null, links, maps };
  });
}

async function planAuthorizedTaskMoves(
  workspaceId: string,
  userId: string,
  taskLinks: readonly WorkItemLinkRow[],
  maps: readonly ProjectStatusMapRow[],
): Promise<PlannedTaskMove[]> {
  if (!(await teammateHolds(workspaceId, userId, { task: ["update"] }))) {
    return [];
  }
  const openProjects = new Set(await accessibleProjectIds(workspaceId, userId));
  const snapshots = await readTaskSyncSnapshots(
    workspaceId,
    taskLinks.map((l) => l.targetId),
  );
  const mapByProject = new Map(maps.map((m) => [m.projectId, m]));
  const planned: PlannedTaskMove[] = [];
  for (const link of taskLinks) {
    const snap = snapshots.get(link.targetId);
    if (!snap || !openProjects.has(snap.projectId)) continue;
    const map = mapByProject.get(snap.projectId);
    if (!map || snap.columnId === map.columnId) continue;
    planned.push({
      linkId: link.id,
      taskId: link.targetId,
      projectId: snap.projectId,
      targetColumnId: map.columnId,
    });
  }
  return planned;
}

async function executeTaskMoves(
  workspaceId: string,
  userId: string,
  origin: string,
  moves: readonly PlannedTaskMove[],
): Promise<AppliedTaskMove[]> {
  const applied: AppliedTaskMove[] = [];
  for (const move of moves) {
    const target = await readColumnSlugById(
      workspaceId,
      move.projectId,
      move.targetColumnId,
    );
    if (!target) continue;
    const updated = await updateKaneoTaskStatus({
      taskId: move.taskId,
      userId,
      status: target.slug,
      sourceOrigin: origin,
    });
    applied.push({
      linkId: move.linkId,
      taskId: move.taskId,
      revision: updated.statusRevision,
      columnId: updated.columnId,
      status: updated.status,
      isFinal: target.isFinal,
    });
  }
  return applied;
}

async function batchUpdateAppliedLinks(
  db: Database,
  appliedMoves: readonly AppliedTaskMove[],
  now: Date,
): Promise<void> {
  if (!appliedMoves.length) return;
  const colCases = sql.join(
    appliedMoves.map(
      (m) =>
        sql`WHEN ${workItemLinks.id} = ${toUuid(m.linkId)}::uuid THEN ${m.columnId}`,
    ),
    sql` `,
  );
  const nameCases = sql.join(
    appliedMoves.map(
      (m) =>
        sql`WHEN ${workItemLinks.id} = ${toUuid(m.linkId)}::uuid THEN ${m.status}`,
    ),
    sql` `,
  );
  const stateCases = sql.join(
    appliedMoves.map(
      (m) =>
        sql`WHEN ${workItemLinks.id} = ${toUuid(m.linkId)}::uuid THEN ${m.isFinal ? "closed" : "open"}`,
    ),
    sql` `,
  );
  const finalCases = sql.join(
    appliedMoves.map(
      (m) =>
        sql`WHEN ${workItemLinks.id} = ${toUuid(m.linkId)}::uuid THEN ${m.isFinal}::boolean`,
    ),
    sql` `,
  );
  const revCases = sql.join(
    appliedMoves.map(
      (m) =>
        sql`WHEN ${workItemLinks.id} = ${toUuid(m.linkId)}::uuid THEN ${m.revision.toString()}::bigint`,
    ),
    sql` `,
  );
  await db
    .update(workItemLinks)
    .set({
      targetColumnId: sql<string | null>`CASE ${colCases} END`,
      externalState: sql<string | null>`CASE ${stateCases} END`,
      externalStateName: sql<string | null>`CASE ${nameCases} END`,
      targetIsFinal: sql<boolean>`CASE ${finalCases} END`,
      lastSyncedRevision: sql<bigint | null>`CASE ${revCases} END`,
      syncedAt: now,
      updatedAt: now,
    })
    .where(
      inArray(
        workItemLinks.id,
        appliedMoves.map((m) => m.linkId),
      ),
    );
}

async function settleOutboundMoves(
  workspaceId: string,
  job: JobQueueRow,
  payload: QuillsToTaskPayload,
  appliedMoves: readonly AppliedTaskMove[],
): Promise<void> {
  const origin = `quills:${payload.entityType}:${payload.entityId}`;
  await withQuillsSystemWorkspace(workspaceId, async (db) => {
    await batchUpdateAppliedLinks(db, appliedMoves, new Date());
    const hops = appliedMoves.map((move) => ({
      hopKey: `auto:outbound:${payload.eventId}:task:${move.taskId}:v${move.revision.toString()}`,
      eventId: payload.eventId,
      linkId: move.linkId,
      entityType: "task",
      entityId: move.taskId,
      entityVersion: move.revision.toString(),
      origin,
      direction: "outbound" as const,
      status: "applied" as const,
      details: { toStatus: move.status, source: payload.entityType },
    }));
    if (hops.length) await recordSyncHops(db, hops);
    await finishQuillsJob(db, job.id, job.leaseToken!);
  });
}

/**
 * `quills.workflow` handler for Quills → Task (`quills_to_task` / `both`) outbound sync (#297).
 */
export async function runQuillsToTaskJob(
  workspaceId: string,
  job: JobQueueRow,
): Promise<void> {
  const payload = quillsToTaskPayloadSchema.parse(job.payload);
  const { userId, links, maps } = await resolveOutboundPlan(
    workspaceId,
    payload,
  );
  const origin = `quills:${payload.entityType}:${payload.entityId}`;
  let appliedMoves: AppliedTaskMove[] = [];
  if (userId && links.length && maps.length) {
    const planned = await planAuthorizedTaskMoves(
      workspaceId,
      userId,
      links,
      maps,
    );
    if (planned.length) {
      appliedMoves = await executeTaskMoves(
        workspaceId,
        userId,
        origin,
        planned,
      );
    }
  }
  await settleOutboundMoves(workspaceId, job, payload, appliedMoves);
}
