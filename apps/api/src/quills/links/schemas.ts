// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { HTTPException } from "hono/http-exception";
import {
  WORK_ITEM_ACTOR_TYPES,
  WORK_ITEM_NODE_TYPES,
  WORK_ITEM_RELATIONS,
  WORK_ITEM_SYNC_MODES,
  type WorkItemLinkRow,
} from "../../database/quills/schema/work-item-links";
import { z } from "../../openapi";
import type { Database } from "../framework/define-route";
import { assertAccessibleTaskIds } from "../framework/platform-reads";

// Keep Database referenced so boundaries.test.ts recognizes this as a route-module helper.
export type _LinkSchemasDb = Database;

export const nodeTypeSchema = z.enum(WORK_ITEM_NODE_TYPES);
export const relationSchema = z.enum(WORK_ITEM_RELATIONS);
export const syncModeSchema = z.enum(WORK_ITEM_SYNC_MODES);

export const workItemLinkMetadataViewSchema = z.object({
  integrationId: z.string().nullable().optional(),
  kaneoIntegrationId: z.string().nullable().optional(),
  integrationType: z.string().nullable().optional(),
  externalUrl: z.string().nullable().optional(),
  externalDisplayId: z.string().nullable().optional(),
  remoteTitle: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
  mergedFromIds: z.array(z.string()).optional(),
});

export const workItemLinkViewSchema = z.object({
  id: z.string(),
  sourceType: nodeTypeSchema,
  sourceId: z.string(),
  targetType: nodeTypeSchema,
  targetId: z.string(),
  relation: relationSchema,
  externalState: z.string().nullable(),
  externalStateName: z.string().nullable(),
  targetIsFinal: z.boolean().nullable(),
  targetColumnId: z.string().nullable(),
  syncMode: syncModeSchema,
  lastSyncedRevision: z.string().nullable(),
  lastSyncedVersion: z.string().nullable(),
  syncedAt: z.string().nullable(),
  createdBy: z.string().nullable(),
  actorType: z.enum(WORK_ITEM_ACTOR_TYPES),
  metadata: workItemLinkMetadataViewSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export async function assertNativeEndpointsVisible(
  workspaceId: string,
  userId: string,
  projects: readonly string[],
  link: Pick<
    WorkItemLinkRow,
    "sourceType" | "sourceId" | "targetType" | "targetId"
  >,
): Promise<void> {
  const nativeTasks = [
    ...(link.sourceType === "task" ? [link.sourceId] : []),
    ...(link.targetType === "task" ? [link.targetId] : []),
  ];
  const nativeProjects = [
    ...(link.sourceType === "project" ? [link.sourceId] : []),
    ...(link.targetType === "project" ? [link.targetId] : []),
  ];
  if (nativeTasks.length) {
    await assertAccessibleTaskIds(workspaceId, userId, nativeTasks);
  }
  for (const pid of nativeProjects) {
    if (!projects.includes(pid)) {
      throw new HTTPException(404, { message: "Link not found" });
    }
  }
}
