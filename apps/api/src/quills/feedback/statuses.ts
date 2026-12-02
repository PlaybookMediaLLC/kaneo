import { and, asc, count, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PostStatusId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { posts } from "../../database/quills/schema/posts";
import {
  postStatuses,
  STATUS_CATEGORIES,
} from "../../database/quills/schema/statuses";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import { checkOrder, positionCase } from "./id-sets";
import { hexColor, idList, page, pageQuery, someField } from "./schemas";

type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const categoryNote =
  "Status group. `active`: open work. `complete`: shipped. `closed`: no longer pursued, for example declined.";
const showOnRoadmapNote =
  "Whether posts in this status show on the public roadmap. A new column roadmap also starts with one column per status that has it.";
const defaultNote =
  "Whether this is the default status, which new posts get when none is named. At most one status is the default.";

const status = z
  .object({
    id: z.string().openapi({
      description: "Post status ID",
      example: "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    name: z
      .string()
      .openapi({ description: "Status name", example: "In progress" }),
    slug: z.string().openapi({
      description:
        "Stable key of the status: lowercase letters, digits and underscores, unique in the workspace",
      example: "in_progress",
    }),
    color: z.string().openapi({
      description: "Color as a six-digit hex code in `#RRGGBB` form",
      example: "#3b82f6",
    }),
    category: z
      .enum(STATUS_CATEGORIES)
      .openapi({ description: categoryNote, example: "active" }),
    position: z.number().openapi({
      description:
        "Sort position within the category, lowest first. Reordering sets it to the status's 0-based index in the new order.",
      example: 2,
    }),
    showOnRoadmap: z.boolean().openapi({ description: showOnRoadmapNote }),
    isDefault: z.boolean().openapi({ description: defaultNote }),
    createdAt: responseTimestamp.openapi({
      description: "When the status was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
  })
  .openapi("QuillsStatus");
const columns = {
  id: postStatuses.id,
  name: postStatuses.name,
  slug: postStatuses.slug,
  color: postStatuses.color,
  category: postStatuses.category,
  position: postStatuses.position,
  showOnRoadmap: postStatuses.showOnRoadmap,
  isDefault: postStatuses.isDefault,
  createdAt: postStatuses.createdAt,
};
const params = z.object({
  statusId: flexibleToTypeIdSchema("post_status").openapi({
    description: "Post status ID",
    example: "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const name = z.string().trim().min(1).max(50);
const live = (id: PostStatusId) =>
  and(eq(postStatuses.id, id), isNull(postStatuses.deletedAt));
const notFound = () => new HTTPException(404, { message: "Status not found" });

/**
 * Locks every live status first. A concurrent flip then commits before this UPDATE takes its
 * snapshot, so two requests cannot leave two defaults under READ COMMITTED.
 */
async function makeDefault(db: Db, id: PostStatusId) {
  await db
    .select({ id: postStatuses.id })
    .from(postStatuses)
    .where(isNull(postStatuses.deletedAt))
    .orderBy(asc(postStatuses.id))
    .for("update");
  await db
    .update(postStatuses)
    .set({ isDefault: eq(postStatuses.id, id) })
    .where(or(eq(postStatuses.isDefault, true), eq(postStatuses.id, id)));
}

const getRow = async (db: Db, id: PostStatusId) => {
  const [row] = await db.select(columns).from(postStatuses).where(live(id));
  if (!row) throw notFound();
  return row;
};

const listStatuses = defineQuillsRoute({
  method: "get",
  path: "/statuses",
  operationId: "listQuillsStatuses",
  summary: "List post statuses",
  description:
    "Lists the workspace's live post statuses, sorted by category (`active`, then `complete`, then `closed`), then by position. Uses offset paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object(pageQuery),
  response: z.object({
    statuses: z.array(status).openapi({
      description: "Statuses on this page, by category, then position",
    }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset to request the next page with, or null on the last page",
      example: 50,
    }),
  }),
  responseDescription: "Statuses by category, then position",
  handler: async ({ db, query }) => {
    const rows = await db
      .select(columns)
      .from(postStatuses)
      .where(isNull(postStatuses.deletedAt))
      .orderBy(
        sql`array_position(array['active','complete','closed'], ${postStatuses.category})`,
        asc(postStatuses.position),
        asc(postStatuses.id),
      )
      .offset(query.offset)
      .limit(query.limit + 1);
    const { items, nextOffset } = page(rows, query);
    return { statuses: items, nextOffset };
  },
});

const getStatus = defineQuillsRoute({
  method: "get",
  path: "/statuses/{statusId}",
  operationId: "getQuillsStatus",
  summary: "Get a post status",
  description:
    "Gets one live post status. Requires the `quills:read` permission.",
  action: "read",
  params,
  response: status,
  responseDescription: "The status",
  errors: { 404: "Status not found or deleted" },
  handler: ({ db, params }) => getRow(db, params.statusId),
});

const createStatus = defineQuillsRoute({
  method: "post",
  path: "/statuses",
  operationId: "createQuillsStatus",
  summary: "Create a post status",
  description:
    "Creates a post status. With `isDefault: true`, it becomes the default and the previous default loses that flag. Records a `status.created` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    name: name.openapi({
      description: "Status name. Leading and trailing spaces are removed.",
      example: "In progress",
    }),
    slug: z
      .string()
      .min(1)
      .max(50)
      .regex(/^[a-z0-9_]+$/, "Use lowercase letters, digits and underscores")
      .openapi({
        description:
          "Stable key of the status: lowercase letters, digits and underscores. Must be unique in the workspace, including deleted statuses. It cannot be changed later.",
        example: "in_progress",
      }),
    color: hexColor,
    category: z.enum(STATUS_CATEGORIES).openapi({ description: categoryNote }),
    position: z.number().int().min(0).max(10000).optional().openapi({
      description:
        "Sort position within the category, lowest first. Defaults to 0.",
      example: 2,
    }),
    showOnRoadmap: z
      .boolean()
      .optional()
      .openapi({ description: `${showOnRoadmapNote} Defaults to false.` }),
    isDefault: z.boolean().optional().openapi({
      description:
        "Whether the new status becomes the default status for new posts. Defaults to false.",
    }),
  }),
  response: status,
  responseDescription: "The created status",
  errors: {
    409: "A status with this slug exists, including a deleted one",
  },
  event: (_input, result) => ({
    type: "status.created",
    entityType: "status",
    entityId: result.id,
  }),
  handler: async ({ db, body }) => {
    // Slugs stay unique against deleted statuses too (the table constraint).
    const [row] = await db
      .insert(postStatuses)
      .values({
        name: body.name,
        slug: body.slug,
        color: body.color,
        category: body.category,
        position: body.position ?? 0,
        showOnRoadmap: body.showOnRoadmap ?? false,
        isDefault: body.isDefault ?? false,
      })
      .onConflictDoNothing()
      .returning({ id: postStatuses.id });
    if (!row)
      throw new HTTPException(409, {
        message: `A status with slug "${body.slug}" already exists`,
      });
    if (body.isDefault) await makeDefault(db, row.id);
    return getRow(db, row.id);
  },
});

const updateStatus = defineQuillsRoute({
  method: "patch",
  path: "/statuses/{statusId}",
  operationId: "updateQuillsStatus",
  summary: "Update a post status",
  description:
    "Changes the fields that the body names; at least one is required. The slug and category cannot be changed. `isDefault: true` makes this the default status and clears the flag on the previous default; `isDefault: false` clears it, leaving no default. Records a `status.updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({
      name: name.optional().openapi({
        description:
          "New status name. Leading and trailing spaces are removed.",
        example: "In progress",
      }),
      color: hexColor.optional(),
      showOnRoadmap: z
        .boolean()
        .optional()
        .openapi({ description: showOnRoadmapNote }),
      isDefault: z.boolean().optional().openapi({
        description:
          "True makes this the default status for new posts; false removes the default flag from it",
      }),
    })
    .refine(someField, "Change at least one field"),
  response: status,
  responseDescription: "The updated status",
  errors: { 404: "Status not found or deleted" },
  event: ({ params }) => ({
    type: "status.updated",
    entityType: "status",
    entityId: params.statusId,
  }),
  handler: async ({ db, params, body }) => {
    await getRow(db, params.statusId);
    if (body.isDefault) await makeDefault(db, params.statusId);
    const changes = {
      name: body.name,
      color: body.color,
      showOnRoadmap: body.showOnRoadmap,
      isDefault: body.isDefault === false ? false : undefined,
    };
    if (someField(changes))
      await db.update(postStatuses).set(changes).where(live(params.statusId));
    return getRow(db, params.statusId);
  },
});

const deleteStatus = defineQuillsRoute({
  method: "delete",
  path: "/statuses/{statusId}",
  operationId: "deleteQuillsStatus",
  summary: "Delete a post status that no post uses",
  description:
    "Soft-deletes a post status. The default status cannot be deleted, nor a status that a live post still uses; move those posts first. The slug stays reserved. Records a `status.deleted` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted status",
      example: "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
  }),
  responseDescription: "The deleted status",
  errors: {
    404: "Status not found or already deleted",
    409: "The status is the default, or live posts still use it",
  },
  event: ({ params }) => ({
    type: "status.deleted",
    entityType: "status",
    entityId: params.statusId,
  }),
  handler: async ({ db, params }) => {
    // FOR UPDATE waits for writers that hold a key-share lock through a post's status foreign key.
    const [row] = await db
      .select({ isDefault: postStatuses.isDefault })
      .from(postStatuses)
      .where(live(params.statusId))
      .for("update");
    if (!row) throw notFound();
    if (row.isDefault)
      throw new HTTPException(409, {
        message: "Set another default status before you delete this one",
      });
    const [used] = await db
      .select({ n: count() })
      .from(posts)
      .where(and(eq(posts.statusId, params.statusId), isNull(posts.deletedAt)));
    if (used!.n > 0)
      throw new HTTPException(409, {
        message: `${used!.n} post(s) use this status. Move them first.`,
      });
    await db
      .update(postStatuses)
      .set({ deletedAt: new Date() })
      .where(live(params.statusId));
    return { id: params.statusId };
  },
});

const reorderStatuses = defineQuillsRoute({
  method: "put",
  path: "/statuses/order",
  operationId: "reorderQuillsStatuses",
  summary: "Reorder all post statuses",
  description:
    "Sets the position of every live post status: each status's position becomes its 0-based index in `statusIds`. Send every live status ID once, in the new order. A partial or stale list changes nothing. Records a `status.reordered` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    statusIds: idList("post_status")
      .min(1)
      .openapi({
        description: "Every live post status ID exactly once, in the new order",
        example: [
          "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
          "post_status_02k7m9p3r5t8v0w2x4y6z8a1b3",
        ],
      }),
  }),
  response: z.object({
    statusIds: z.array(z.string()).openapi({
      description: "The status IDs in their new order",
      example: [
        "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
        "post_status_02k7m9p3r5t8v0w2x4y6z8a1b3",
      ],
    }),
  }),
  responseDescription: "The new order",
  errors: {
    404: "A status ID is unknown or deleted",
    409: "The list leaves out a live status",
  },
  event: ({ workspaceId, body }) => ({
    type: "status.reordered",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { count: String(body.statusIds.length) },
  }),
  handler: async ({ db, body: { statusIds } }) => {
    const rows = await db
      .select({ id: postStatuses.id })
      .from(postStatuses)
      .where(isNull(postStatuses.deletedAt))
      .orderBy(asc(postStatuses.id))
      .for("update");
    checkOrder(
      statusIds,
      rows.map((row) => row.id),
    );
    await db
      .update(postStatuses)
      .set({ position: positionCase(postStatuses.id, statusIds) })
      .where(inArray(postStatuses.id, statusIds));
    return { statusIds };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...reorderStatuses)
  .openapi(...listStatuses)
  .openapi(...getStatus)
  .openapi(...createStatus)
  .openapi(...updateStatus)
  .openapi(...deleteStatus);
