import { and, asc, eq, inArray } from "drizzle-orm";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { workItemLinks } from "../../../database/quills/schema/work-item-links";
import {
  readTaskSyncSnapshots,
  type TaskSyncSnapshot,
} from "../../framework/platform-reads";
import { enqueueQuillsJobs } from "../queue";

const RECONCILE_BATCH = 100;

type ReconcileCandidate = {
  id: (typeof workItemLinks.$inferSelect)["id"];
  targetId: string;
  lastSyncedRevision: bigint | null;
};

function classifyDrift(
  candidates: readonly ReconcileCandidate[],
  snapshots: ReadonlyMap<string, TaskSyncSnapshot>,
) {
  const missingLinkIds: ReconcileCandidate["id"][] = [];
  const driftedTasks = new Map<string, bigint>();
  for (const row of candidates) {
    const snap = snapshots.get(row.targetId);
    if (!snap) {
      missingLinkIds.push(row.id);
      continue;
    }
    if (
      row.lastSyncedRevision === null ||
      row.lastSyncedRevision !== snap.statusRevision
    ) {
      driftedTasks.set(row.targetId, snap.statusRevision);
    }
  }
  return { missingLinkIds, driftedTasks };
}

/**
 * Out-of-transaction downtime reconciliation (#297):
 * Phase 1: short Quills read of active task links.
 * Phase 2: batch platformDb read of live task `status_revision` (outside any Quills tx).
 * Phase 3: short Quills tx detaching missing/moved tasks (#1867) and enqueuing
 *          time-bucketed `task-sync` jobs for drifted tasks.
 */
export async function runLinkReconcile(
  workspaceId: string,
): Promise<{ detached: number; enqueued: number }> {
  const candidates = await withQuillsSystemWorkspace(workspaceId, (db) =>
    db
      .select({
        id: workItemLinks.id,
        targetId: workItemLinks.targetId,
        lastSyncedRevision: workItemLinks.lastSyncedRevision,
      })
      .from(workItemLinks)
      .where(
        and(
          eq(workItemLinks.targetType, "task"),
          inArray(workItemLinks.syncMode, ["pull", "both"]),
        ),
      )
      .orderBy(asc(workItemLinks.syncedAt), asc(workItemLinks.id))
      .limit(RECONCILE_BATCH),
  );
  if (!candidates.length) return { detached: 0, enqueued: 0 };

  const taskIds = [...new Set(candidates.map((c) => c.targetId))];
  const snapshots = await readTaskSyncSnapshots(workspaceId, taskIds);
  const { missingLinkIds, driftedTasks } = classifyDrift(candidates, snapshots);
  const missingSet = new Set(missingLinkIds);
  const checkedIds = candidates
    .filter((c) => !missingSet.has(c.id) && !driftedTasks.has(c.targetId))
    .map((c) => c.id);

  const now = new Date();
  const minuteBucket = Math.floor(now.getTime() / 60_000);
  await withQuillsSystemWorkspace(workspaceId, async (db) => {
    if (missingLinkIds.length) {
      await db
        .delete(workItemLinks)
        .where(inArray(workItemLinks.id, missingLinkIds));
    }
    if (checkedIds.length) {
      await db
        .update(workItemLinks)
        .set({ syncedAt: now })
        .where(inArray(workItemLinks.id, checkedIds));
    }
    if (driftedTasks.size) {
      await enqueueQuillsJobs(
        db,
        [...driftedTasks.entries()].map(([taskId, rev]) => ({
          queue: "quills.workflow" as const,
          payload: { taskId, origin: "reconcile:task" },
          dedupeKey: `task-sync:${taskId}:reconcile:v${rev.toString()}:${minuteBucket}`,
          maxAttempts: 3,
        })),
      );
    }
  });
  return { detached: missingLinkIds.length, enqueued: driftedTasks.size };
}
