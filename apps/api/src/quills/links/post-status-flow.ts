import { toUuid, type PostId, type PostStatusId } from "@kaneo/ids";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Database } from "../../database/quills/client";
import { boards } from "../../database/quills/schema/boards";
import { hookDeliveries } from "../../database/quills/schema/hook-deliveries";
import { posts } from "../../database/quills/schema/posts";
import type { ProjectStatusMapRow } from "../../database/quills/schema/project-status-map";
import { postStatuses } from "../../database/quills/schema/statuses";
import {
  workItemLinks,
  type WorkItemLinkRow,
} from "../../database/quills/schema/work-item-links";
import type { QuillsChange } from "../events";
import type { TaskSyncSnapshot } from "../framework/platform-reads";
import { statusForTaskStage } from "../integrations/task-sync";
import { formatNodeId } from "./node-ids";
import type { SyncHopInput } from "./sync-ledger";

export type TaskStage = "planned" | "in_progress" | "done";

export interface FinalityGroup {
  allFinal: boolean;
  anyFinal: boolean;
}

export async function computeSiblingFinality(
  db: Database,
  sourceType: "post" | "ticket",
  sourceIds: readonly string[],
): Promise<Map<string, FinalityGroup>> {
  const map = new Map<string, FinalityGroup>();
  if (!sourceIds.length) return map;
  const rows = await db
    .select({
      sourceId: workItemLinks.sourceId,
      targetIsFinal: workItemLinks.targetIsFinal,
    })
    .from(workItemLinks)
    .where(
      and(
        eq(workItemLinks.sourceType, sourceType),
        inArray(workItemLinks.sourceId, [...sourceIds]),
        eq(workItemLinks.targetType, "task"),
        inArray(workItemLinks.syncMode, ["pull", "both"]),
      ),
    )
    .limit(2000);
  const grouped = new Map<string, boolean[]>();
  for (const row of rows) {
    const list = grouped.get(row.sourceId) ?? [];
    list.push(Boolean(row.targetIsFinal));
    grouped.set(row.sourceId, list);
  }
  for (const [id, states] of grouped) {
    map.set(id, {
      allFinal: states.length > 0 && states.every(Boolean),
      anyFinal: states.some(Boolean),
    });
  }
  return map;
}

export function finalityPasses(
  snapshot: TaskSyncSnapshot,
  policy: "all_final" | "any_final",
  group: FinalityGroup | undefined,
): boolean {
  if (!snapshot.isFinal || !group) return true;
  return policy === "any_final" ? group.anyFinal : group.allFinal;
}

interface PostCandidate {
  postId: PostId;
  targetStatusId: PostStatusId;
  link: WorkItemLinkRow;
}

function selectTargetPostStatus(params: {
  post: { id: PostId; statusId: PostStatusId | null; boardId: string };
  settings: (typeof boards.$inferSelect)["settings"] | undefined;
  mapping: ProjectStatusMapRow | undefined;
  stage: TaskStage | null;
  statusById: ReadonlyMap<PostStatusId, { category: string }>;
  reopenOnRegress: boolean;
}): PostStatusId | null {
  const { post, settings, mapping, stage, statusById, reopenOnRegress } =
    params;
  if (!settings) return null;
  const targetId = mapping
    ? mapping.postStatusId
    : stage
      ? statusForTaskStage(settings, stage)
      : null;
  if (!targetId || targetId === post.statusId) return null;
  const targetStatus = statusById.get(targetId);
  if (!targetStatus) return null;
  const current = post.statusId ? statusById.get(post.statusId) : null;
  const blockedRegress =
    !reopenOnRegress &&
    current?.category === "complete" &&
    targetStatus.category !== "complete";
  return blockedRegress ? null : targetId;
}

async function claimPostDeliveries(
  db: Database,
  jobId: string,
  candidates: readonly PostCandidate[],
): Promise<PostCandidate[]> {
  if (!candidates.length) return [];
  const claimed = await db
    .insert(hookDeliveries)
    .values(
      candidates.map((c) => ({
        jobId: `task-sync:${jobId}:${c.postId}`,
        hookType: "task_sync",
      })),
    )
    .onConflictDoNothing()
    .returning({ key: hookDeliveries.jobId });
  const claimedSet = new Set(claimed.map((d) => d.key));
  return candidates.filter((c) =>
    claimedSet.has(`task-sync:${jobId}:${c.postId}`),
  );
}

async function batchUpdatePosts(
  db: Database,
  items: readonly PostCandidate[],
): Promise<void> {
  if (!items.length) return;
  const cases = sql.join(
    items.map(
      (c) =>
        sql`WHEN ${posts.id} = ${toUuid(c.postId)}::uuid THEN ${toUuid(c.targetStatusId)}::uuid`,
    ),
    sql` `,
  );
  await db
    .update(posts)
    .set({
      statusId: sql<PostStatusId>`CASE ${cases} END`,
      updatedAt: new Date(),
    })
    .where(
      inArray(
        posts.id,
        items.map((c) => c.postId),
      ),
    );
}

async function loadPostFlowLookup(
  db: Database,
  links: readonly WorkItemLinkRow[],
) {
  const postIds = [
    ...new Set(links.map((l) => formatNodeId("post", l.sourceId) as PostId)),
  ].sort();
  const lockedPosts = await db
    .select({ id: posts.id, statusId: posts.statusId, boardId: posts.boardId })
    .from(posts)
    .where(and(inArray(posts.id, postIds), isNull(posts.deletedAt)))
    .orderBy(asc(posts.id))
    .for("update");
  if (!lockedPosts.length) return null;
  const boardRows = await db
    .select({ id: boards.id, settings: boards.settings })
    .from(boards)
    .where(
      and(
        inArray(boards.id, [...new Set(lockedPosts.map((p) => p.boardId))]),
        isNull(boards.deletedAt),
      ),
    );
  const liveStatuses = await db
    .select({ id: postStatuses.id, category: postStatuses.category })
    .from(postStatuses)
    .where(isNull(postStatuses.deletedAt));
  return {
    lockedPosts,
    boardMap: new Map(boardRows.map((b) => [b.id, b.settings])),
    statusById: new Map(liveStatuses.map((s) => [s.id, s])),
    linkByPostId: new Map(
      links.map((l) => [formatNodeId("post", l.sourceId), l]),
    ),
  };
}

function buildPostResults(
  toApply: readonly PostCandidate[],
  jobId: string,
  origin: string,
  snapshot: TaskSyncSnapshot,
): { events: QuillsChange[]; hops: SyncHopInput[] } {
  return {
    events: toApply.map((c) => ({
      type: "post.status_changed" as const,
      entityType: "post" as const,
      entityId: c.postId,
      payload: { statusId: c.targetStatusId, source: "task" },
    })),
    hops: toApply.map((c) => ({
      hopKey: `auto:internal:${jobId}:post:${c.postId}:v${snapshot.statusRevision.toString()}`,
      eventId: jobId,
      linkId: c.link.id,
      entityType: "post",
      entityId: c.postId,
      entityVersion: snapshot.statusRevision.toString(),
      origin,
      direction: "internal",
      status: "applied",
      details: {
        toStatus: c.targetStatusId,
        columnId: snapshot.columnId ?? undefined,
        source: "task",
      },
    })),
  };
}

/** Locks linked posts in sorted order and applies batched status transitions. */
export async function applyPostTransitions(
  db: Database,
  input: {
    jobId: string;
    origin: string;
    snapshot: TaskSyncSnapshot;
    stage: TaskStage | null;
    mapping: ProjectStatusMapRow | undefined;
    links: readonly WorkItemLinkRow[];
  },
): Promise<{ events: QuillsChange[]; hops: SyncHopInput[] }> {
  const { links, mapping, snapshot, stage, jobId, origin } = input;
  if (!links.length) return { events: [], hops: [] };
  const lookup = await loadPostFlowLookup(db, links);
  if (!lookup) return { events: [], hops: [] };
  // Read sibling task finality AFTER acquiring FOR UPDATE locks on parent posts so
  // concurrent final-task transitions cannot both observe the other sibling as non-final.
  const finality = await computeSiblingFinality(
    db,
    "post",
    links.map((l) => l.sourceId),
  );

  const policy = mapping?.multiTaskPolicy ?? "all_final";
  const reopenOnRegress = mapping?.reopenOnRegress ?? true;
  const candidates: PostCandidate[] = [];
  for (const post of lookup.lockedPosts) {
    const link = lookup.linkByPostId.get(post.id);
    if (
      !link ||
      !finalityPasses(snapshot, policy, finality.get(link.sourceId))
    ) {
      continue;
    }
    const targetStatusId = selectTargetPostStatus({
      post,
      settings: lookup.boardMap.get(post.boardId),
      mapping,
      stage,
      statusById: lookup.statusById,
      reopenOnRegress,
    });
    if (targetStatusId)
      candidates.push({ postId: post.id, targetStatusId, link });
  }
  const toApply = await claimPostDeliveries(db, jobId, candidates);
  await batchUpdatePosts(db, toApply);
  return buildPostResults(toApply, jobId, origin, snapshot);
}
