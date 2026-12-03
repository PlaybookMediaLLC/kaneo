import { and, desc, eq, or } from "drizzle-orm";
import { workItemLinks } from "../../database/quills/schema/work-item-links";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { loadProjects } from "../feedback/visibility";
import { defineQuillsRoute } from "../framework/define-route";
import {
  filterVisibleNativeNodes,
  readTaskSyncSnapshots,
  type TaskSyncSnapshot,
} from "../framework/platform-reads";
import {
  canonicalizeLinkEndpoints,
  formatWorkItemLink,
  normalizeNodeId,
} from "./node-ids";
import {
  assertNativeEndpointsVisible,
  nodeTypeSchema,
  relationSchema,
  syncModeSchema,
  workItemLinkViewSchema,
} from "./schemas";
import {
  assertQuillsNodeAccessible,
  insertWorkItemLink,
  workItemLinkQuillsVisibilitySql,
} from "./service";

type LinkView = z.output<typeof workItemLinkViewSchema>;

async function filterViewsByNativeVisibility(
  items: readonly LinkView[],
  workspaceId: string,
  userId: string,
): Promise<LinkView[]> {
  const taskIds: string[] = [];
  const projectIds: string[] = [];
  for (const item of items) {
    if (item.sourceType === "task") taskIds.push(item.sourceId);
    if (item.targetType === "task") taskIds.push(item.targetId);
    if (item.sourceType === "project") projectIds.push(item.sourceId);
    if (item.targetType === "project") projectIds.push(item.targetId);
  }
  const { visibleTaskIds, visibleProjectIds } = await filterVisibleNativeNodes(
    workspaceId,
    userId,
    { taskIds, projectIds },
  );
  return items.filter((item) => {
    if (item.sourceType === "task" && !visibleTaskIds.has(item.sourceId)) {
      return false;
    }
    if (item.targetType === "task" && !visibleTaskIds.has(item.targetId)) {
      return false;
    }
    if (
      item.sourceType === "project" &&
      !visibleProjectIds.has(item.sourceId)
    ) {
      return false;
    }
    if (
      item.targetType === "project" &&
      !visibleProjectIds.has(item.targetId)
    ) {
      return false;
    }
    return true;
  });
}

const listWorkItemLinks = defineQuillsRoute({
  method: "get",
  path: "/work-item-links",
  operationId: "listQuillsWorkItemLinks",
  summary: "List unified work-item links visible to the caller (#297)",
  action: "read",
  native: { project: ["read"] },
  query: z.object({
    itemType: nodeTypeSchema.optional(),
    itemId: z.string().min(1).max(200).optional(),
    sourceType: nodeTypeSchema.optional(),
    sourceId: z.string().min(1).max(200).optional(),
    targetType: nodeTypeSchema.optional(),
    targetId: z.string().min(1).max(200).optional(),
    relation: relationSchema.optional(),
    syncMode: syncModeSchema.optional(),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
  response: z.object({
    items: z.array(workItemLinkViewSchema),
    nextOffset: z.number().nullable(),
  }),
  responseDescription: "Visible unified work-item links",
  errors: { 400: "Invalid filter parameters", 403: "Insufficient permission" },
  load: loadProjects,
  handler: async ({ db, actor, query, loaded }) => {
    const conditions = [
      workItemLinkQuillsVisibilitySql(actor.principalId, loaded),
    ];
    if (query.itemType && query.itemId) {
      const id = normalizeNodeId(query.itemType, query.itemId);
      conditions.push(
        or(
          and(
            eq(workItemLinks.sourceType, query.itemType),
            eq(workItemLinks.sourceId, id),
          ),
          and(
            eq(workItemLinks.targetType, query.itemType),
            eq(workItemLinks.targetId, id),
          ),
        )!,
      );
    }
    if (query.sourceType) {
      conditions.push(eq(workItemLinks.sourceType, query.sourceType));
      if (query.sourceId) {
        const sid = normalizeNodeId(query.sourceType, query.sourceId);
        conditions.push(eq(workItemLinks.sourceId, sid));
      }
    }
    if (query.targetType) {
      conditions.push(eq(workItemLinks.targetType, query.targetType));
      if (query.targetId) {
        const tid = normalizeNodeId(query.targetType, query.targetId);
        conditions.push(eq(workItemLinks.targetId, tid));
      }
    }
    if (query.relation)
      conditions.push(eq(workItemLinks.relation, query.relation));
    if (query.syncMode)
      conditions.push(eq(workItemLinks.syncMode, query.syncMode));
    const rows = await db
      .select()
      .from(workItemLinks)
      .where(and(...conditions))
      .orderBy(desc(workItemLinks.createdAt), workItemLinks.id)
      .offset(query.offset)
      .limit(query.limit + 1);
    const hasMore = rows.length > query.limit;
    const page = rows.slice(0, query.limit);
    return {
      items: page.map(formatWorkItemLink),
      nextOffset: hasMore ? query.offset + query.limit : null,
    };
  },
  after: async (result, { workspaceId, userId }) => ({
    items: await filterViewsByNativeVisibility(
      result.items,
      workspaceId,
      userId,
    ),
    nextOffset: result.nextOffset,
  }),
});

interface CreateLinkPreload {
  projects: string[];
  taskSnapshot?: TaskSyncSnapshot;
}

const createWorkItemLink = defineQuillsRoute({
  method: "post",
  path: "/work-item-links",
  operationId: "createQuillsWorkItemLink",
  summary: "Create a unified link between any two work items (#297)",
  action: "update",
  body: z.object({
    sourceType: nodeTypeSchema,
    sourceId: z.string().min(1).max(200),
    targetType: nodeTypeSchema,
    targetId: z.string().min(1).max(200),
    relation: relationSchema.default("relates_to"),
    syncMode: syncModeSchema.default("both"),
    externalState: z.string().max(64).nullable().optional(),
    externalStateName: z.string().max(120).nullable().optional(),
  }),
  load: async (ctx): Promise<CreateLinkPreload> => {
    const projects = await loadProjects(ctx);
    const endpoints = canonicalizeLinkEndpoints(ctx.body);
    await assertNativeEndpointsVisible(
      ctx.workspaceId,
      ctx.userId,
      projects,
      endpoints,
    );
    let taskSnapshot: TaskSyncSnapshot | undefined;
    if (endpoints.targetType === "task") {
      const snaps = await readTaskSyncSnapshots(ctx.workspaceId, [
        endpoints.targetId,
      ]);
      taskSnapshot = snaps.get(endpoints.targetId);
    }
    return { projects, taskSnapshot };
  },
  response: z.object({
    link: workItemLinkViewSchema,
    created: z.boolean(),
  }),
  responseDescription: "Created or existing unified work-item link",
  errors: {
    400: "Invalid link endpoints or self-link",
    404: "Endpoint not found",
  },
  event: (_ctx, result) =>
    result.created && {
      type: "link.created",
      entityType: "work_item_link",
      entityId: result.link.id,
      payload: {
        sourceType: result.link.sourceType,
        sourceId: result.link.sourceId,
        targetType: result.link.targetType,
        targetId: result.link.targetId,
        relation: result.link.relation,
      },
    },
  handler: async ({ db, actor, body, loaded }) => {
    const endpoints = canonicalizeLinkEndpoints(body);
    await assertQuillsNodeAccessible(
      db,
      endpoints.sourceType,
      endpoints.sourceId,
      loaded.projects,
    );
    await assertQuillsNodeAccessible(
      db,
      endpoints.targetType,
      endpoints.targetId,
      loaded.projects,
    );
    const { row, created } = await insertWorkItemLink(db, {
      endpoints,
      syncMode: body.syncMode,
      actorPrincipalId: actor.principalId,
      actorType: "user",
      taskSnapshot: loaded.taskSnapshot,
      externalState: body.externalState ?? null,
      externalStateName: body.externalStateName ?? null,
    });
    return { link: formatWorkItemLink(row), created };
  },
});

export const workItemLinksRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listWorkItemLinks)
  .openapi(...createWorkItemLink);
