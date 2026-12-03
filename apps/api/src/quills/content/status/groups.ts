import { asc, eq, inArray, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../../openapi";
import {
  statusComponentGroups,
  statusComponents,
} from "../../../database/quills/schema/status";
import { defineQuillsRoute } from "../../framework/define-route";
import { checkOrder, positionCase } from "../../feedback/id-sets";
import { someField } from "../../feedback/schemas";
import { orderList } from "../help-center/shared";
import { notFound } from "./shared";

const group = z
  .object({
    id: z.string().openapi({
      description: "Group ID",
      example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
    }),
    name: z.string().openapi({
      description: "Group name shown on the status page",
      example: "Core services",
    }),
    position: z.number().openapi({
      description:
        "Sort position among groups, starting at 0; lower comes first",
      example: 0,
    }),
    collapsed: z.boolean().openapi({
      description: "Whether the public status page shows the group collapsed",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the group was created, in ISO 8601 UTC",
      example: "2026-10-01T09:00:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description:
        "When the group was last renamed or collapsed, in ISO 8601 UTC",
      example: "2026-11-18T14:32:05.000Z",
    }),
  })
  .openapi("QuillsStatusGroup");
const columns = {
  id: statusComponentGroups.id,
  name: statusComponentGroups.name,
  position: statusComponentGroups.position,
  collapsed: statusComponentGroups.collapsed,
  createdAt: statusComponentGroups.createdAt,
  updatedAt: statusComponentGroups.updatedAt,
};
const params = z.object({
  groupId: flexibleToTypeIdSchema("status_group").openapi({
    description: "Group ID, as a TypeID or a UUID",
    example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
  }),
});
const name = z.string().trim().min(1).max(200).openapi({
  description: "Group name, 1 to 200 characters after trimming",
  example: "Core services",
});
const collapsed = z.boolean().optional().openapi({
  description:
    "Whether the public status page shows the group collapsed. Default false on create.",
});
const event =
  (
    type:
      | "status.group_created"
      | "status.group_updated"
      | "status.group_deleted",
  ) =>
  (_input: unknown, result: { id: string }) => ({
    type,
    entityType: "status_group" as const,
    entityId: result.id,
  });

const createGroup = defineQuillsRoute({
  method: "post",
  path: "/status/groups",
  operationId: "createQuillsStatusGroup",
  summary: "Create a status component group",
  description:
    "Creates a status component group at the end of the order. Records a `status.group_created` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({ name, collapsed }),
  response: group,
  responseDescription: "The created group",
  event: event("status.group_created"),
  handler: async ({ db, body }) => {
    const [row] = await db
      .insert(statusComponentGroups)
      .values({
        name: body.name,
        collapsed: body.collapsed ?? false,
        position: sql`(select coalesce(max(${statusComponentGroups.position}), -1) + 1 from ${statusComponentGroups})`,
      })
      .returning(columns);
    return row!;
  },
});

const updateGroup = defineQuillsRoute({
  method: "patch",
  path: "/status/groups/{groupId}",
  operationId: "updateQuillsStatusGroup",
  summary: "Rename or collapse a status component group",
  description:
    "Renames a group or changes whether it shows collapsed; send at least one field. Records a `status.group_updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({ name: name.optional(), collapsed })
    .refine(someField, "Change at least one field"),
  response: group,
  responseDescription: "The updated group",
  errors: { 404: "Group not found" },
  event: event("status.group_updated"),
  handler: async ({ db, params, body }) => {
    const [row] = await db
      .update(statusComponentGroups)
      .set({
        name: body.name,
        collapsed: body.collapsed,
        updatedAt: new Date(),
      })
      .where(eq(statusComponentGroups.id, params.groupId))
      .returning(columns);
    if (!row) throw notFound("Group");
    return row;
  },
});

const deleteGroup = defineQuillsRoute({
  method: "delete",
  path: "/status/groups/{groupId}",
  operationId: "deleteQuillsStatusGroup",
  summary: "Delete a status component group",
  description:
    "Permanently deletes a group. Its components stay and become ungrouped. Records a `status.group_deleted` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted group",
      example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
    }),
  }),
  responseDescription: "The deleted group",
  errors: { 404: "Group not found" },
  event: event("status.group_deleted"),
  handler: async ({ db, params }) => {
    // The foreign key ungroups the components. Lock them in id order first, as a lifecycle
    // recompute does, so the cascade cannot deadlock against one.
    await db
      .select({ id: statusComponents.id })
      .from(statusComponents)
      .where(eq(statusComponents.groupId, params.groupId))
      .orderBy(asc(statusComponents.id))
      .for("no key update");
    const [row] = await db
      .delete(statusComponentGroups)
      .where(eq(statusComponentGroups.id, params.groupId))
      .returning({ id: statusComponentGroups.id });
    if (!row) throw notFound("Group");
    return row;
  },
});

const reorderGroups = defineQuillsRoute({
  method: "put",
  path: "/status/groups/order",
  operationId: "reorderQuillsStatusGroups",
  summary: "Reorder all status component groups",
  description:
    "Sets the order of all status component groups. Send every group ID exactly once, in the new order; a partial or stale list changes nothing. Records a `status.groups_reordered` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    groupIds: orderList("status_group").openapi({
      description:
        "Every group ID exactly once, in the new order, as TypeIDs or UUIDs (1 to 500)",
      example: ["status_group_01jd3j8fssz5awsh8vhtpre95b"],
    }),
  }),
  response: z.object({
    groupIds: z.array(z.string()).openapi({
      description: "Group IDs in their new order",
      example: ["status_group_01jd3j8fssz5awsh8vhtpre95b"],
    }),
  }),
  responseDescription: "The new order",
  errors: {
    404: "A listed group does not exist",
    409: "The list does not name every group exactly once",
  },
  event: ({ workspaceId, body }) => ({
    type: "status.groups_reordered",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { count: String(body.groupIds.length) },
  }),
  handler: async ({ db, body: { groupIds } }) => {
    const rows = await db
      .select({ id: statusComponentGroups.id })
      .from(statusComponentGroups)
      .orderBy(asc(statusComponentGroups.id))
      .for("update");
    checkOrder(
      groupIds,
      rows.map((row) => row.id),
    );
    await db
      .update(statusComponentGroups)
      .set({ position: positionCase(statusComponentGroups.id, groupIds) })
      .where(inArray(statusComponentGroups.id, groupIds));
    return { groupIds };
  },
});

// Static paths first: /status/groups/{groupId} would otherwise match them.
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...reorderGroups)
  .openapi(...createGroup)
  .openapi(...updateGroup)
  .openapi(...deleteGroup);
