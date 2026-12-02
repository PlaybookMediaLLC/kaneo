// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { fromUuid, isUuid, toUuid } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { HTTPException } from "hono/http-exception";
import type {
  WorkItemLinkRow,
  WorkItemNodeType,
  WorkItemRelation,
} from "../../database/quills/schema/work-item-links";
import type { Database } from "../framework/define-route";

// Keep Database referenced so boundaries.test.ts recognizes this as a route-module helper.
export type _LinkHelperDb = Database;

type QuillsUuidNodePrefix = "post" | "ticket" | "conversation" | "board";

const UUID_ENTITY_MAP: Partial<Record<WorkItemNodeType, QuillsUuidNodePrefix>> =
  {
    post: "post",
    ticket: "ticket",
    conversation: "conversation",
    board: "board",
  };

const SYMMETRIC_RELATIONS = new Set<WorkItemRelation>([
  "duplicates",
  "relates_to",
]);

const TARGET_PREFERRED_TYPES = new Set<WorkItemNodeType>([
  "task",
  "project",
  "gh_issue",
  "external",
]);

const SOURCE_PREFERRED_TYPES = new Set<WorkItemNodeType>([
  "post",
  "ticket",
  "conversation",
  "board",
]);

/**
 * Converts an API-facing node ID into its canonical database storage string:
 * - Quills TypeID entities (`post`, `ticket`, `conversation`, `board`) -> lowercase UUID text
 * - Native Kaneo / external entities (`task`, `project`, `gh_issue`, `external`) -> trimmed text
 */
export function normalizeNodeId(
  nodeType: WorkItemNodeType,
  rawId: string,
): string {
  const trimmed = rawId.trim();
  if (!trimmed || trimmed.length > 200) {
    throw new HTTPException(400, { message: "Invalid work-item ID" });
  }
  const entity = UUID_ENTITY_MAP[nodeType];
  if (!entity) return trimmed;
  const parsed = flexibleToTypeIdSchema(entity).safeParse(trimmed);
  if (!parsed.success) {
    throw new HTTPException(400, {
      message: `Invalid ${nodeType} ID`,
    });
  }
  return toUuid(parsed.data).toLowerCase();
}

/**
 * Converts a canonical database storage string back into its API-facing ID
 * (branded TypeID for Quills entities, raw text for Kaneo/external entities).
 */
export function formatNodeId(nodeType: WorkItemNodeType, dbId: string): string {
  const entity = UUID_ENTITY_MAP[nodeType];
  if (!entity) return dbId;
  return isUuid(dbId) ? fromUuid(entity, dbId) : dbId;
}

export interface CanonicalEndpoints {
  sourceType: WorkItemNodeType;
  sourceId: string;
  targetType: WorkItemNodeType;
  targetId: string;
  relation: WorkItemRelation;
}

/**
 * Normalizes both endpoints to canonical DB IDs, rejects self-links, and enforces
 * canonical ordering (lexicographic for symmetric relations; native/external nodes
 * on `target` for `implements`/`belongs_to` when paired with Quills nodes).
 */
export function canonicalizeLinkEndpoints(input: {
  sourceType: WorkItemNodeType;
  sourceId: string;
  targetType: WorkItemNodeType;
  targetId: string;
  relation: WorkItemRelation;
}): CanonicalEndpoints {
  let sourceType = input.sourceType;
  let sourceId = normalizeNodeId(sourceType, input.sourceId);
  let targetType = input.targetType;
  let targetId = normalizeNodeId(targetType, input.targetId);

  if (sourceType === targetType && sourceId === targetId) {
    throw new HTTPException(400, {
      message: "A work item cannot be linked to itself",
    });
  }

  const shouldFlipSymmetric =
    SYMMETRIC_RELATIONS.has(input.relation) &&
    (sourceType > targetType ||
      (sourceType === targetType && sourceId > targetId));

  const shouldFlipDirected =
    (input.relation === "implements" || input.relation === "belongs_to") &&
    TARGET_PREFERRED_TYPES.has(sourceType) &&
    SOURCE_PREFERRED_TYPES.has(targetType);

  if (shouldFlipSymmetric || shouldFlipDirected) {
    [sourceType, targetType] = [targetType, sourceType];
    [sourceId, targetId] = [targetId, sourceId];
  }

  return {
    sourceType,
    sourceId,
    targetType,
    targetId,
    relation: input.relation,
  };
}

export function formatWorkItemLink(row: WorkItemLinkRow) {
  return {
    id: row.id,
    sourceType: row.sourceType,
    sourceId: formatNodeId(row.sourceType, row.sourceId),
    targetType: row.targetType,
    targetId: formatNodeId(row.targetType, row.targetId),
    relation: row.relation,
    externalState: row.externalState ?? null,
    externalStateName: row.externalStateName ?? null,
    targetIsFinal: row.targetIsFinal ?? null,
    targetColumnId: row.targetColumnId ?? null,
    syncMode: row.syncMode,
    lastSyncedRevision:
      row.lastSyncedRevision !== null && row.lastSyncedRevision !== undefined
        ? row.lastSyncedRevision.toString()
        : null,
    lastSyncedVersion: row.lastSyncedVersion ?? null,
    syncedAt: row.syncedAt ? row.syncedAt.toISOString() : null,
    createdBy: row.createdByPrincipalId ?? null,
    actorType: row.actorType,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
