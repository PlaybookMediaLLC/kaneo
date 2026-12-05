// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { toUuid, type PostId } from "@kaneo/ids";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { postTasks } from "../../database/quills/schema/platform-links";
import { ticketPosts } from "../../database/quills/schema/releases";
import {
  workItemLinks,
  type WorkItemLinkRow,
  type WorkItemNodeType,
} from "../../database/quills/schema/work-item-links";
import type { Database } from "../framework/define-route";
import { withLinkMirrorSuppressed } from "../framework/link-mirror";
import {
  canonicalizeLinkEndpoints,
  normalizeNodeId,
  type CanonicalEndpoints,
} from "./node-ids";

export interface ReparentedLinkRecord {
  linkId: string;
  originalSourceType: WorkItemNodeType;
  originalSourceId: string;
  originalTargetType: WorkItemNodeType;
  originalTargetId: string;
  relation: WorkItemLinkRow["relation"];
  action: "moved" | "deduped" | "self_deleted";
  survivingLinkId?: string;
  snapshot?: {
    syncMode: WorkItemLinkRow["syncMode"];
    externalState: string | null;
    externalStateName: string | null;
    metadata: WorkItemLinkRow["metadata"];
  };
}

type NodeKeyInput = {
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  relation: string;
};

const linkKey = (r: NodeKeyInput) =>
  `${r.relation}:${r.sourceType}:${r.sourceId}:${r.targetType}:${r.targetId}`;

const linkSnapshot = (row: WorkItemLinkRow) => ({
  syncMode: row.syncMode,
  externalState: row.externalState ?? null,
  externalStateName: row.externalStateName ?? null,
  metadata: row.metadata ?? {},
});

function buildMovedLinkRow(
  row: WorkItemLinkRow,
  endpoints: CanonicalEndpoints,
  mergedFromIds: string[],
): typeof workItemLinks.$inferInsert {
  return {
    sourceType: endpoints.sourceType,
    sourceId: endpoints.sourceId,
    targetType: endpoints.targetType,
    targetId: endpoints.targetId,
    relation: endpoints.relation,
    externalState: row.externalState,
    externalStateName: row.externalStateName,
    targetIsFinal: row.targetIsFinal,
    targetColumnId: row.targetColumnId,
    syncMode: row.syncMode,
    lastSyncedRevision: row.lastSyncedRevision,
    lastSyncedVersion: row.lastSyncedVersion,
    syncedAt: row.syncedAt,
    createdByPrincipalId: row.createdByPrincipalId,
    actorType: row.actorType,
    metadata: { ...row.metadata, mergedFromIds },
  };
}

function planRowReparent(
  row: WorkItemLinkRow,
  nodeType: "post" | "ticket" | "conversation",
  fromCanonical: string,
  toCanonical: string,
  existingByKey: ReadonlyMap<string, WorkItemLinkRow>,
) {
  const nextSourceId =
    row.sourceType === nodeType && row.sourceId === fromCanonical
      ? toCanonical
      : row.sourceId;
  const nextTargetId =
    row.targetType === nodeType && row.targetId === fromCanonical
      ? toCanonical
      : row.targetId;
  const base = {
    linkId: row.id,
    originalSourceType: row.sourceType,
    originalSourceId: row.sourceId,
    originalTargetType: row.targetType,
    originalTargetId: row.targetId,
    relation: row.relation,
    snapshot: linkSnapshot(row),
  };
  if (row.sourceType === row.targetType && nextSourceId === nextTargetId) {
    return { record: { ...base, action: "self_deleted" as const } };
  }
  const nextEndpoints = canonicalizeLinkEndpoints({
    sourceType: row.sourceType,
    sourceId: nextSourceId,
    targetType: row.targetType,
    targetId: nextTargetId,
    relation: row.relation,
  });
  const conflict = existingByKey.get(linkKey(nextEndpoints));
  if (conflict) {
    const mergedFromIds = [
      ...new Set([...(conflict.metadata?.mergedFromIds ?? []), fromCanonical]),
    ];
    return {
      record: {
        ...base,
        action: "deduped" as const,
        survivingLinkId: conflict.id,
      },
      dedupeUpdate: { id: conflict.id, mergedFromIds },
    };
  }
  const mergedFromIds = [
    ...new Set([...(row.metadata?.mergedFromIds ?? []), fromCanonical]),
  ];
  return {
    record: { ...base, action: "moved" as const },
    insertRow: buildMovedLinkRow(row, nextEndpoints, mergedFromIds),
  };
}

function whereTouchesNode(nodeType: WorkItemNodeType, canonicalId: string) {
  return or(
    and(
      eq(workItemLinks.sourceType, nodeType),
      eq(workItemLinks.sourceId, canonicalId),
    ),
    and(
      eq(workItemLinks.targetType, nodeType),
      eq(workItemLinks.targetId, canonicalId),
    ),
  );
}

async function applyDedupeMetadataUpdates(
  db: Database,
  dedupeUpdates: readonly {
    id: WorkItemLinkRow["id"];
    mergedFromIds: string[];
  }[],
): Promise<void> {
  if (!dedupeUpdates.length) return;
  const cases = dedupeUpdates.map(
    (u) =>
      sql`WHEN ${workItemLinks.id} = ${toUuid(u.id)}::uuid THEN jsonb_set(coalesce(${workItemLinks.metadata}, '{}'::jsonb), '{mergedFromIds}', ${JSON.stringify(u.mergedFromIds)}::jsonb, true)`,
  );
  await db
    .update(workItemLinks)
    .set({
      metadata: sql`CASE ${sql.join(cases, sql` `)} ELSE ${workItemLinks.metadata} END`,
      updatedAt: new Date(),
    })
    .where(
      inArray(
        workItemLinks.id,
        dedupeUpdates.map((u) => u.id),
      ),
    );
}

/**
 * Reparents all `work_item_link` rows pointing at `fromId` onto `toId` inside the
 * caller's merge transaction (post merges and ticket/conversation merges).
 */
export async function reparentWorkItemLinks(
  db: Database,
  nodeType: "post" | "ticket" | "conversation",
  fromId: string,
  toId: string,
): Promise<ReparentedLinkRecord[]> {
  const fromCanonical = normalizeNodeId(nodeType, fromId);
  const toCanonical = normalizeNodeId(nodeType, toId);
  if (fromCanonical === toCanonical) return [];

  const rows = await db
    .select()
    .from(workItemLinks)
    .where(whereTouchesNode(nodeType, fromCanonical))
    .orderBy(workItemLinks.id)
    .for("update");
  if (!rows.length) return [];

  const targetRows = await db
    .select()
    .from(workItemLinks)
    .where(whereTouchesNode(nodeType, toCanonical));
  const existingByKey = new Map(targetRows.map((r) => [linkKey(r), r]));

  const plans = rows.map((row) =>
    planRowReparent(row, nodeType, fromCanonical, toCanonical, existingByKey),
  );
  const toInsert = plans.flatMap((p) => (p.insertRow ? [p.insertRow] : []));
  const dedupeUpdates = plans.flatMap((p) =>
    p.dedupeUpdate ? [p.dedupeUpdate] : [],
  );

  await db.delete(workItemLinks).where(
    inArray(
      workItemLinks.id,
      rows.map((r) => r.id),
    ),
  );
  if (toInsert.length) {
    await db.insert(workItemLinks).values(toInsert).onConflictDoNothing();
  }
  await applyDedupeMetadataUpdates(db, dedupeUpdates);
  return plans.map((p) => p.record);
}

/** Mirrors legacy `post_tasks` and `ticket_posts` onto `canonicalPostId` during post merge. */
export async function reparentLegacyPostLinks(
  db: Database,
  duplicatePostId: PostId,
  canonicalPostId: PostId,
): Promise<void> {
  await withLinkMirrorSuppressed(db, async () => {
    const dupTasks = await db
      .select({ taskId: postTasks.taskId, source: postTasks.source })
      .from(postTasks)
      .where(eq(postTasks.postId, duplicatePostId));
    const dupTickets = await db
      .select({
        ticketId: ticketPosts.ticketId,
        createdByPrincipalId: ticketPosts.createdByPrincipalId,
      })
      .from(ticketPosts)
      .where(eq(ticketPosts.postId, duplicatePostId));
    if (dupTasks.length) {
      await db
        .insert(postTasks)
        .values(dupTasks.map((t) => ({ postId: canonicalPostId, ...t })))
        .onConflictDoNothing();
    }
    if (dupTickets.length) {
      await db
        .insert(ticketPosts)
        .values(dupTickets.map((t) => ({ postId: canonicalPostId, ...t })))
        .onConflictDoNothing();
    }
  });
}

function toRestoredLinkInsert(rec: ReparentedLinkRecord) {
  return {
    sourceType: rec.originalSourceType,
    sourceId: rec.originalSourceId,
    targetType: rec.originalTargetType,
    targetId: rec.originalTargetId,
    relation: rec.relation,
    syncMode: rec.snapshot?.syncMode ?? "both",
    externalState: rec.snapshot?.externalState ?? null,
    externalStateName: rec.snapshot?.externalStateName ?? null,
    metadata: rec.snapshot?.metadata ?? {},
    actorType: "system" as const,
  };
}

async function restoreFromRecords(
  db: Database,
  nodeType: "post" | "ticket" | "conversation",
  restoredCanonical: string,
  targetCanonical: string,
  records: readonly ReparentedLinkRecord[],
) {
  const movedKeys = records
    .filter((rec) => rec.action === "moved")
    .map((rec) =>
      canonicalizeLinkEndpoints({
        sourceType: rec.originalSourceType,
        sourceId:
          rec.originalSourceType === nodeType &&
          rec.originalSourceId === restoredCanonical
            ? targetCanonical
            : rec.originalSourceId,
        targetType: rec.originalTargetType,
        targetId:
          rec.originalTargetType === nodeType &&
          rec.originalTargetId === restoredCanonical
            ? targetCanonical
            : rec.originalTargetId,
        relation: rec.relation,
      }),
    );

  if (movedKeys.length) {
    await db
      .delete(workItemLinks)
      .where(
        or(
          ...movedKeys.map((k) =>
            and(
              eq(workItemLinks.sourceType, k.sourceType),
              eq(workItemLinks.sourceId, k.sourceId),
              eq(workItemLinks.targetType, k.targetType),
              eq(workItemLinks.targetId, k.targetId),
              eq(workItemLinks.relation, k.relation),
            ),
          ),
        ),
      );
  }
  await db
    .insert(workItemLinks)
    .values(records.map(toRestoredLinkInsert))
    .onConflictDoNothing();
}

function buildRestoredRowFromTag(
  row: WorkItemLinkRow,
  nodeType: "post" | "ticket" | "conversation",
  restoredCanonical: string,
  targetCanonical: string,
): typeof workItemLinks.$inferInsert {
  const endpoints = canonicalizeLinkEndpoints({
    sourceType: row.sourceType,
    sourceId:
      row.sourceType === nodeType && row.sourceId === targetCanonical
        ? restoredCanonical
        : row.sourceId,
    targetType: row.targetType,
    targetId:
      row.targetType === nodeType && row.targetId === targetCanonical
        ? restoredCanonical
        : row.targetId,
    relation: row.relation,
  });
  const remaining = (row.metadata?.mergedFromIds ?? []).filter(
    (id) => id !== restoredCanonical,
  );
  return buildMovedLinkRow(row, endpoints, remaining);
}

/** Restores reparented `work_item_link` rows on unmerge / undo-merge. */
export async function restoreReparentedLinks(
  db: Database,
  nodeType: "post" | "ticket" | "conversation",
  restoredId: string,
  targetId: string,
  records?: readonly ReparentedLinkRecord[],
): Promise<void> {
  const restoredCanonical = normalizeNodeId(nodeType, restoredId);
  const targetCanonical = normalizeNodeId(nodeType, targetId);
  if (records?.length) {
    await restoreFromRecords(
      db,
      nodeType,
      restoredCanonical,
      targetCanonical,
      records,
    );
    return;
  }

  const tagged = await db
    .select()
    .from(workItemLinks)
    .where(
      and(
        whereTouchesNode(nodeType, targetCanonical),
        sql`${workItemLinks.metadata}->'mergedFromIds' @> ${JSON.stringify([restoredCanonical])}::jsonb`,
      ),
    );
  if (!tagged.length) return;

  const restoreRows = tagged.map((row) =>
    buildRestoredRowFromTag(row, nodeType, restoredCanonical, targetCanonical),
  );
  await db.insert(workItemLinks).values(restoreRows).onConflictDoNothing();
}
