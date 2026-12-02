import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { StatusComponentGroupId, StatusComponentId } from "@kaneo/ids";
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
import { idList, someField } from "../../feedback/schemas";
import { orderList, requireSegments } from "../help-center/shared";
import {
  componentStatus,
  notFound,
  writeComponentStatus,
  type Db,
} from "./shared";

export const component = z
  .object({
    id: z.string().openapi({
      description: "Component ID",
      example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
    }),
    groupId: z.string().nullable().openapi({
      description: "Group the component belongs to. Null: ungrouped.",
      example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
    }),
    name: z.string().openapi({
      description: "Component name shown on the status page",
      example: "API",
    }),
    description: z.string().nullable().openapi({
      description:
        "Short description shown with the component. Null when none is set.",
      example: "REST API and webhooks",
    }),
    status: componentStatus,
    position: z.number().openapi({
      description:
        "Sort position across all components, starting at 0; lower comes first",
      example: 0,
    }),
    showUptime: z.boolean().openapi({
      description:
        "Whether the public status page shows the component's 90-day uptime",
    }),
    segmentIds: z.array(z.string()).openapi({
      description:
        "Segment IDs whose members can see the component on the public page. Empty: every viewer of the page sees it.",
      example: ["segment_11jd3pq5e6eycndy0yp57rcybv"],
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the component was created, in ISO 8601 UTC",
      example: "2026-10-01T09:00:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description:
        "When the component's details or status last changed, in ISO 8601 UTC",
      example: "2026-11-18T14:32:05.000Z",
    }),
  })
  .openapi("QuillsStatusComponent");
export const componentColumns = {
  id: statusComponents.id,
  groupId: statusComponents.groupId,
  name: statusComponents.name,
  description: statusComponents.description,
  status: statusComponents.status,
  position: statusComponents.position,
  showUptime: statusComponents.showUptime,
  segmentIds: statusComponents.segmentIds,
  createdAt: statusComponents.createdAt,
  updatedAt: statusComponents.updatedAt,
};
const params = z.object({
  componentId: flexibleToTypeIdSchema("status_component").openapi({
    description: "Component ID, as a TypeID or a UUID",
    example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
  }),
});
const live = (id: StatusComponentId) =>
  and(eq(statusComponents.id, id), isNull(statusComponents.deletedAt));
const fields = {
  name: z.string().trim().min(1).max(200).openapi({
    description: "Component name, 1 to 200 characters after trimming",
    example: "API",
  }),
  description: z.string().trim().max(2000).nullable().optional().openapi({
    description:
      "Short description, up to 2,000 characters. Null or an empty string clears it.",
    example: "REST API and webhooks",
  }),
  groupId: flexibleToTypeIdSchema("status_group")
    .nullable()
    .optional()
    .openapi({
      description:
        "Group to place the component in, as a TypeID or a UUID. Null: ungrouped. Absent on create: ungrouped.",
      example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
    }),
  showUptime: z.boolean().optional().openapi({
    description:
      "Whether the public status page shows the component's uptime. Default true on create.",
  }),
  segmentIds: idList("segment")
    .optional()
    .openapi({
      description:
        "Segment IDs whose members can see the component on the public page, at most 50 distinct IDs. Empty: every viewer of the page sees it. Default empty on create.",
      example: ["segment_11jd3pq5e6eycndy0yp57rcybv"],
    }),
  status: componentStatus.optional().openapi({
    description:
      "Live status: `operational`, `under_maintenance`, `degraded_performance`, `partial_outage` or `major_outage`. On create it is the starting status (default `operational`) and writes no uptime history. On update a change appends to the uptime history.",
  }),
};

async function requireGroup(
  db: Db,
  id: StatusComponentGroupId | null | undefined,
) {
  if (!id) return;
  const [row] = await db
    .select({ id: statusComponentGroups.id })
    .from(statusComponentGroups)
    .where(eq(statusComponentGroups.id, id))
    .for("key share");
  if (!row) throw notFound("Group");
}

async function componentById(db: Db, id: StatusComponentId) {
  const [row] = await db
    .select(componentColumns)
    .from(statusComponents)
    .where(live(id));
  if (!row) throw notFound("Component");
  return row;
}

// ponytail: returns every live component and group (the editor tree); page it if pages grow past hundreds.
const listComponents = defineQuillsRoute({
  method: "get",
  path: "/status/components",
  operationId: "listQuillsStatusComponents",
  summary: "List status components by group",
  description:
    "Lists every group with its live components, then the ungrouped components, each in position order. Deleted components are left out; segment gates do not hide components from teammates. Not paginated. Requires the `quills:read` permission.",
  action: "read",
  response: z.object({
    groups: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Group ID",
            example: "status_group_01jd3j8fssz5awsh8vhtpre95b",
          }),
          name: z.string().openapi({
            description: "Group name",
            example: "Core services",
          }),
          position: z.number().openapi({
            description:
              "Sort position among groups, starting at 0; lower comes first",
            example: 0,
          }),
          collapsed: z.boolean().openapi({
            description:
              "Whether the public status page shows the group collapsed",
          }),
          components: z.array(component).openapi({
            description:
              "Live components in the group, in position order. Can be empty.",
          }),
        }),
      )
      .openapi({ description: "Every group, in position order" }),
    ungrouped: z.array(component).openapi({
      description: "Live components in no group, in position order",
    }),
  }),
  responseDescription: "The component tree",
  handler: async ({ db }) => {
    const groups = await db
      .select({
        id: statusComponentGroups.id,
        name: statusComponentGroups.name,
        position: statusComponentGroups.position,
        collapsed: statusComponentGroups.collapsed,
      })
      .from(statusComponentGroups)
      .orderBy(
        asc(statusComponentGroups.position),
        asc(statusComponentGroups.id),
      );
    const components = await db
      .select(componentColumns)
      .from(statusComponents)
      .where(isNull(statusComponents.deletedAt))
      .orderBy(asc(statusComponents.position), asc(statusComponents.id));
    return {
      groups: groups.map((group) => ({
        ...group,
        components: components.filter((c) => c.groupId === group.id),
      })),
      ungrouped: components.filter((c) => !c.groupId),
    };
  },
});

const getComponent = defineQuillsRoute({
  method: "get",
  path: "/status/components/{componentId}",
  operationId: "getQuillsStatusComponent",
  summary: "Get a status component",
  description:
    "Returns one live status component. Requires the `quills:read` permission.",
  action: "read",
  params,
  response: component,
  responseDescription: "The component",
  errors: { 404: "Component not found or deleted" },
  handler: ({ db, params }) => componentById(db, params.componentId),
});

const createComponent = defineQuillsRoute({
  method: "post",
  path: "/status/components",
  operationId: "createQuillsStatusComponent",
  summary: "Create a status component",
  description:
    "Creates a status component at the end of the order. Its starting status writes no uptime history. Records a `status.component_created` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object(fields),
  response: component,
  responseDescription: "The created component",
  errors: {
    404: "The group does not exist, or a segment does not exist or is deleted",
  },
  event: (_input, result) => ({
    type: "status.component_created",
    entityType: "status_component",
    entityId: result.id,
  }),
  handler: async ({ db, body }) => {
    await requireGroup(db, body.groupId);
    await requireSegments(db, body.segmentIds);
    const [row] = await db
      .insert(statusComponents)
      .values({
        name: body.name,
        description: body.description || null,
        groupId: body.groupId ?? null,
        status: body.status ?? "operational",
        showUptime: body.showUptime ?? true,
        segmentIds: body.segmentIds ?? [],
        position: sql`(select coalesce(max(${statusComponents.position}), -1) + 1 from ${statusComponents})`,
      })
      .returning(componentColumns);
    return row!;
  },
});

const updateComponent = defineQuillsRoute({
  method: "patch",
  path: "/status/components/{componentId}",
  operationId: "updateQuillsStatusComponent",
  summary: "Update a status component or set its live status",
  description:
    "Updates a component's details or sets its live status; send at least one field. A `status` change appends to the uptime history, records a `status.component_changed` event with the previous and new status, and returns `previousStatus`; other changes record `status.component_updated`. A body with only `status` is the hook for monitoring automation. A later change to an incident or maintenance window that affects the component recomputes its status from the open items. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({ ...fields, name: fields.name.optional() })
    .refine(someField, "Change at least one field"),
  response: component.extend({
    previousStatus: componentStatus.nullable().openapi({
      description:
        "Status before this request, when the request changed it. Null when the status did not change.",
    }),
  }),
  responseDescription: "The updated component",
  errors: {
    404: "Component not found or deleted, the group does not exist, or a segment does not exist or is deleted",
  },
  event: (_input, result) => ({
    type: result.previousStatus
      ? "status.component_changed"
      : "status.component_updated",
    entityType: "status_component",
    entityId: result.id,
    payload: (result.previousStatus
      ? { previousStatus: result.previousStatus, status: result.status }
      : {}) as Record<string, string>,
  }),
  handler: async ({ db, params: { componentId }, body }) => {
    const [current] = await db
      .select({ id: statusComponents.id, status: statusComponents.status })
      .from(statusComponents)
      .where(live(componentId))
      .for("no key update");
    if (!current) throw notFound("Component");
    await requireGroup(db, body.groupId);
    await requireSegments(db, body.segmentIds);
    await db
      .update(statusComponents)
      .set({
        name: body.name,
        description:
          body.description === undefined ? undefined : body.description || null,
        groupId: body.groupId,
        showUptime: body.showUptime,
        segmentIds: body.segmentIds,
        updatedAt: new Date(),
      })
      .where(live(componentId));
    const changed =
      body.status !== undefined &&
      (await writeComponentStatus(db, current, body.status, "manual", null));
    return {
      ...(await componentById(db, componentId)),
      previousStatus: changed ? current.status : null,
    };
  },
});

const deleteComponent = defineQuillsRoute({
  method: "delete",
  path: "/status/components/{componentId}",
  operationId: "deleteQuillsStatusComponent",
  summary: "Delete a status component",
  description:
    "Soft-deletes a status component: it leaves the status page and the editor, incident history keeps its links, and incident and maintenance changes skip it. Records a `status.component_deleted` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted component",
      example: "status_component_11jd3kfbf5kznwj47tan9zt24m",
    }),
  }),
  responseDescription: "The deleted component",
  errors: { 404: "Component not found or already deleted" },
  event: ({ params }) => ({
    type: "status.component_deleted",
    entityType: "status_component",
    entityId: params.componentId,
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .update(statusComponents)
      .set({ deletedAt: new Date() })
      .where(live(params.componentId))
      .returning({ id: statusComponents.id });
    if (!row) throw notFound("Component");
    return row;
  },
});

const reorderComponents = defineQuillsRoute({
  method: "put",
  path: "/status/components/order",
  operationId: "reorderQuillsStatusComponents",
  summary: "Reorder all status components",
  description:
    "Sets the order of all live status components. Send every live component ID exactly once, in the new order; a partial or stale list changes nothing. Records a `status.components_reordered` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    componentIds: orderList("status_component").openapi({
      description:
        "Every live component ID exactly once, in the new order, as TypeIDs or UUIDs (1 to 500)",
      example: [
        "status_component_11jd3kfbf5kznwj47tan9zt24m",
        "status_component_11jd3pzx45hy43kwjrp1xpa7z3",
      ],
    }),
  }),
  response: z.object({
    componentIds: z.array(z.string()).openapi({
      description: "Component IDs in their new order",
      example: [
        "status_component_11jd3kfbf5kznwj47tan9zt24m",
        "status_component_11jd3pzx45hy43kwjrp1xpa7z3",
      ],
    }),
  }),
  responseDescription: "The new order",
  errors: {
    404: "A listed component does not exist or is deleted",
    409: "The list does not name every live component exactly once",
  },
  event: ({ workspaceId, body }) => ({
    type: "status.components_reordered",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { count: String(body.componentIds.length) },
  }),
  handler: async ({ db, body: { componentIds } }) => {
    // Locked in id order, as a lifecycle recompute takes them.
    const rows = await db
      .select({ id: statusComponents.id })
      .from(statusComponents)
      .where(isNull(statusComponents.deletedAt))
      .orderBy(asc(statusComponents.id))
      .for("no key update");
    checkOrder(
      componentIds,
      rows.map((row) => row.id),
    );
    await db
      .update(statusComponents)
      .set({ position: positionCase(statusComponents.id, componentIds) })
      .where(inArray(statusComponents.id, componentIds));
    return { componentIds };
  },
});

// Static paths first: /status/components/{componentId} would otherwise match them.
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...reorderComponents)
  .openapi(...listComponents)
  .openapi(...getComponent)
  .openapi(...createComponent)
  .openapi(...updateComponent)
  .openapi(...deleteComponent);
