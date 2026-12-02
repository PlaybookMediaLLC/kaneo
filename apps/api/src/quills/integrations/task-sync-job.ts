import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  withQuillsSystemWorkspace,
  type Database,
} from "../../database/quills/client";
import type { JobQueueRow } from "../../database/quills/schema/job-queue";
import { projectStatusMap } from "../../database/quills/schema/project-status-map";
import { workItemLinks } from "../../database/quills/schema/work-item-links";
import {
  readProjectTasksByColumnSlug,
  readTaskSyncSnapshot,
  taskSyncStage,
  type TaskSyncSnapshot,
} from "../framework/platform-reads";
import {
  enqueueQuillsJob,
  enqueueQuillsJobs,
  finishQuillsJob,
} from "../jobs/queue";
import { applyTaskStatusFlow } from "../links/status-flow";

export const taskSyncPayloadSchema = z
  .object({
    taskId: z.string().min(1).max(200),
    stage: z.enum(["planned", "in_progress", "done"]).optional(),
    origin: z.string().max(200).optional(),
    cursorLinkId: z.string().max(100).optional(),
  })
  .strict();

async function shouldEnqueueTaskSync(
  db: Database,
  snapshot: TaskSyncSnapshot,
  hasStage: boolean,
): Promise<boolean> {
  const links = await db
    .select({ sourceType: workItemLinks.sourceType })
    .from(workItemLinks)
    .where(
      and(
        eq(workItemLinks.targetType, "task"),
        eq(workItemLinks.targetId, snapshot.taskId),
        inArray(workItemLinks.syncMode, ["pull", "both"]),
        inArray(workItemLinks.sourceType, ["post", "ticket"]),
      ),
    )
    .limit(5);
  if (!links.length) return false;
  if (hasStage || links.some((l) => l.sourceType === "ticket")) return true;
  if (!snapshot.columnId) return false;

  const [explicitMap] = await db
    .select({ syncDirection: projectStatusMap.syncDirection })
    .from(projectStatusMap)
    .where(
      and(
        eq(projectStatusMap.projectId, snapshot.projectId),
        eq(projectStatusMap.columnId, snapshot.columnId),
      ),
    )
    .limit(1);
  return (
    explicitMap?.syncDirection === "task_to_quills" ||
    explicitMap?.syncDirection === "both"
  );
}

/**
 * Durable handoff from Kaneo task mutations (`task.status_changed`, `task.moved`,
 * `task.updated`) into Quills' `quills.workflow` queue.
 * Drops immediate echoes originated by `quills_to_task`.
 */
export async function handOffTaskStatus(event: {
  taskId?: unknown;
  sourceOrigin?: unknown;
  sourceIntegrationId?: unknown;
}) {
  if (typeof event.taskId !== "string") return;
  if (
    typeof event.sourceOrigin === "string" &&
    event.sourceOrigin.startsWith("quills:")
  ) {
    return;
  }
  const snapshot = await readTaskSyncSnapshot(event.taskId);
  if (!snapshot) return;
  const resolvedStage = await taskSyncStage(event.taskId, snapshot.workspaceId);
  const origin =
    typeof event.sourceIntegrationId === "string"
      ? `integration:${event.sourceIntegrationId}`
      : "platform:task";

  await withQuillsSystemWorkspace(snapshot.workspaceId, async (db) => {
    if (!(await shouldEnqueueTaskSync(db, snapshot, Boolean(resolvedStage)))) {
      return;
    }
    await enqueueQuillsJob(
      db,
      "quills.workflow",
      {
        taskId: snapshot.taskId,
        ...(resolvedStage ? { stage: resolvedStage.stage } : {}),
        origin,
      },
      `task-sync:${snapshot.taskId}:${resolvedStage?.stage ?? snapshot.status}:${randomUUID()}`,
      3,
    );
  });
}

/**
 * Handles `column.finality_changed` (#297): re-evaluates linked posts & tickets for tasks
 * sitting in a column whose `is_final` flag was just toggled.
 */
export async function handOffColumnFinality(event: {
  projectId?: unknown;
  status?: unknown;
}) {
  if (typeof event.projectId !== "string" || typeof event.status !== "string") {
    return;
  }
  const found = await readProjectTasksByColumnSlug(
    event.projectId,
    event.status,
  );
  if (!found || !found.taskIds.length) return;
  await withQuillsSystemWorkspace(found.workspaceId, async (db) => {
    const linked = await db
      .select({ targetId: workItemLinks.targetId })
      .from(workItemLinks)
      .where(
        and(
          eq(workItemLinks.targetType, "task"),
          inArray(workItemLinks.targetId, found.taskIds),
          inArray(workItemLinks.syncMode, ["pull", "both"]),
        ),
      )
      .limit(200);
    const uniqueTaskIds = [...new Set(linked.map((r) => r.targetId))];
    if (!uniqueTaskIds.length) return;
    await enqueueQuillsJobs(
      db,
      uniqueTaskIds.map((taskId) => ({
        queue: "quills.workflow" as const,
        payload: {
          taskId,
          origin: `platform:column_finality:${event.projectId}`,
        },
        dedupeKey: `task-sync:${taskId}:finality:${randomUUID()}`,
        maxAttempts: 3,
      })),
    );
  });
}

/**
 * `quills.workflow`: atomically syncs linked posts and tickets from the task's live snapshot
 * in one transaction (`work_item_link -> posts -> lockTickets(true)`).
 */
export async function runTaskSyncJob(workspaceId: string, job: JobQueueRow) {
  const payload = taskSyncPayloadSchema.parse(job.payload);
  const snapshot = await readTaskSyncSnapshot(payload.taskId, workspaceId);
  await withQuillsSystemWorkspace(workspaceId, async (db) => {
    if (snapshot) {
      await applyTaskStatusFlow(db, {
        jobId: job.jobId,
        taskId: payload.taskId,
        snapshot,
        stage: payload.stage ?? null,
        origin: payload.origin ?? "platform:task",
        cursorLinkId: payload.cursorLinkId,
      });
    }
    await finishQuillsJob(db, job.id, job.leaseToken!);
  });
}
