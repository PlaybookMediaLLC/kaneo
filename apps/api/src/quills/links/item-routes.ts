import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { workItemLinks } from "../../database/quills/schema/work-item-links";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { loadProjects } from "../feedback/visibility";
import { defineQuillsRoute } from "../framework/define-route";
import { formatWorkItemLink } from "./node-ids";
import {
  assertNativeEndpointsVisible,
  syncModeSchema,
  workItemLinkViewSchema,
} from "./schemas";
import { assertQuillsNodeAccessible, removeWorkItemLink } from "./service";

async function assertLinkQuillsEndpointsVisible(
  db: Parameters<typeof assertQuillsNodeAccessible>[0],
  link: typeof workItemLinks.$inferSelect,
  projects: readonly string[],
) {
  await assertQuillsNodeAccessible(
    db,
    link.sourceType,
    link.sourceId,
    projects,
  );
  await assertQuillsNodeAccessible(
    db,
    link.targetType,
    link.targetId,
    projects,
  );
}

const updateWorkItemLink = defineQuillsRoute({
  method: "patch",
  path: "/work-item-links/{linkId}",
  operationId: "updateQuillsWorkItemLink",
  summary: "Update sync mode or external state on a work-item link (#297)",
  action: "update",
  params: z.object({
    linkId: flexibleToTypeIdSchema("wil"),
  }),
  body: z.object({
    syncMode: syncModeSchema.optional(),
    externalState: z.string().max(64).nullable().optional(),
    externalStateName: z.string().max(120).nullable().optional(),
  }),
  load: loadProjects,
  prepare: async ({ db, actor, params, loaded }) => {
    const [existing] = await db
      .select()
      .from(workItemLinks)
      .where(eq(workItemLinks.id, params.linkId))
      .limit(1);
    if (!existing) throw new HTTPException(404, { message: "Link not found" });
    await assertLinkQuillsEndpointsVisible(db, existing, loaded);
    return { existing, userId: actor.userId, projects: loaded };
  },
  call: async (prepared, { workspaceId }) => {
    await assertNativeEndpointsVisible(
      workspaceId,
      prepared.userId,
      prepared.projects,
      prepared.existing,
    );
    return true;
  },
  response: z.object({
    link: workItemLinkViewSchema,
    stateChanged: z.boolean(),
  }),
  responseDescription: "Updated unified work-item link",
  errors: { 404: "Link not found" },
  event: (_ctx, result) =>
    result.stateChanged && {
      type: "link.state_changed",
      entityType: "work_item_link",
      entityId: result.link.id,
      payload: {
        sourceType: result.link.sourceType,
        sourceId: result.link.sourceId,
        targetType: result.link.targetType,
        targetId: result.link.targetId,
        relation: result.link.relation,
        syncMode: result.link.syncMode,
        externalState: result.link.externalState ?? "",
      },
    },
  handler: async ({ db, params, body }) => {
    const [existing] = await db
      .select()
      .from(workItemLinks)
      .where(eq(workItemLinks.id, params.linkId))
      .limit(1);
    if (!existing) throw new HTTPException(404, { message: "Link not found" });
    const stateChanged =
      (body.syncMode !== undefined && body.syncMode !== existing.syncMode) ||
      (body.externalState !== undefined &&
        body.externalState !== existing.externalState) ||
      (body.externalStateName !== undefined &&
        body.externalStateName !== existing.externalStateName);
    const [updated] = await db
      .update(workItemLinks)
      .set({
        ...(body.syncMode !== undefined && { syncMode: body.syncMode }),
        ...(body.externalState !== undefined && {
          externalState: body.externalState,
          syncedAt: new Date(),
        }),
        ...(body.externalStateName !== undefined && {
          externalStateName: body.externalStateName,
        }),
        updatedAt: new Date(),
      })
      .where(eq(workItemLinks.id, params.linkId))
      .returning();
    return { link: formatWorkItemLink(updated!), stateChanged };
  },
});

const deleteWorkItemLink = defineQuillsRoute({
  method: "delete",
  path: "/work-item-links/{linkId}",
  operationId: "deleteQuillsWorkItemLink",
  summary: "Delete a unified work-item link (#297)",
  action: "update",
  params: z.object({
    linkId: flexibleToTypeIdSchema("wil"),
  }),
  load: loadProjects,
  prepare: async ({ db, actor, params, loaded }) => {
    const [existing] = await db
      .select()
      .from(workItemLinks)
      .where(eq(workItemLinks.id, params.linkId))
      .limit(1);
    if (!existing) throw new HTTPException(404, { message: "Link not found" });
    await assertLinkQuillsEndpointsVisible(db, existing, loaded);
    return { existing, userId: actor.userId, projects: loaded };
  },
  call: async (prepared, { workspaceId }) => {
    await assertNativeEndpointsVisible(
      workspaceId,
      prepared.userId,
      prepared.projects,
      prepared.existing,
    );
    return true;
  },
  response: z.object({
    deleted: z.boolean(),
    link: workItemLinkViewSchema,
  }),
  responseDescription: "Deleted link summary",
  errors: { 404: "Link not found" },
  event: (_ctx, result) =>
    result.deleted && {
      type: "link.deleted",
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
  handler: async ({ db, params }) => {
    const [existing] = await db
      .select()
      .from(workItemLinks)
      .where(eq(workItemLinks.id, params.linkId))
      .limit(1);
    if (!existing) throw new HTTPException(404, { message: "Link not found" });
    await removeWorkItemLink(db, existing);
    return { deleted: true, link: formatWorkItemLink(existing) };
  },
});

export const workItemLinkItemRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...updateWorkItemLink)
  .openapi(...deleteWorkItemLink);
