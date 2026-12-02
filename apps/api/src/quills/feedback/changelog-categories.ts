import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { ChangelogCategoryId, SegmentId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { changelogCategories } from "../../database/quills/schema/changelog-categories";
import { segments } from "../../database/quills/schema/segments";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import { checkOrder, positionCase, requireAll } from "./id-sets";
import { hexColor, idList, page, pageQuery, someField } from "./schemas";

type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const segmentIdsDescription =
  "IDs of the customer segments that may see entries in this category. Empty: no restriction. Otherwise an entry in the category shows only to signed-in members of one of these segments.";

const category = z
  .object({
    id: z.string().openapi({
      description: "Changelog category ID",
      example: "changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9e",
    }),
    name: z.string().openapi({
      description: "Category name, unique in the workspace regardless of case",
      example: "Improvement",
    }),
    color: z.string().openapi({
      description: "Category color as a hex code",
      example: "#3b82f6",
    }),
    segmentIds: z.array(z.string()).openapi({
      description: segmentIdsDescription,
      example: ["segment_01jd3k8m2q5r7t9v1w3x5y7z9b"],
    }),
    position: z.number().openapi({
      description: "Sort position, starting at 0; lower comes first",
      example: 2,
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the category was created, in ISO 8601 UTC",
      example: "2026-09-01T10:00:00.000Z",
    }),
  })
  .openapi("QuillsChangelogCategory");
const columns = {
  id: changelogCategories.id,
  name: changelogCategories.name,
  color: changelogCategories.color,
  segmentIds: changelogCategories.segmentIds,
  position: changelogCategories.position,
  createdAt: changelogCategories.createdAt,
};
const params = z.object({
  categoryId: flexibleToTypeIdSchema("changelog_category").openapi({
    description: "Changelog category ID",
    example: "changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9e",
  }),
});
const name = z.string().trim().min(1).max(50).openapi({
  description:
    "Category name, 1 to 50 characters after trimming. Must be unique in the workspace regardless of case.",
  example: "Improvement",
});
const segmentIdsInput = {
  description: `${segmentIdsDescription} Up to 50 IDs, each once; every ID must be a segment that is not deleted.`,
  example: ["segment_01jd3k8m2q5r7t9v1w3x5y7z9b"],
};
const notFound = () =>
  new HTTPException(404, { message: "Category not found" });
const duplicate = (value: string) =>
  new HTTPException(409, {
    message: `A category named "${value}" already exists`,
  });
const categoryEvent =
  (
    type:
      | "changelog.category_created"
      | "changelog.category_updated"
      | "changelog.category_deleted",
  ) =>
  (_input: unknown, result: { id: string }) => ({
    type,
    entityType: "changelog" as const,
    entityId: result.id,
  });

/** Names are unique without regard to case (the table's lower(name) index). */
async function assertUniqueName(
  db: Db,
  value: string,
  except?: ChangelogCategoryId,
) {
  const [found] = await db
    .select({ id: changelogCategories.id })
    .from(changelogCategories)
    .where(
      and(
        sql`lower(${changelogCategories.name}) = lower(${value})`,
        except ? ne(changelogCategories.id, except) : undefined,
      ),
    );
  if (found) throw duplicate(value);
}

async function requireSegments(db: Db, ids: SegmentId[] | undefined) {
  if (ids?.length)
    requireAll(
      ids,
      await db
        .select({ id: segments.id })
        .from(segments)
        .where(and(inArray(segments.id, ids), isNull(segments.deletedAt))),
      "Segment",
    );
}

const listCategories = defineQuillsRoute({
  method: "get",
  path: "/changelog/categories",
  operationId: "listQuillsChangelogCategories",
  summary: "List changelog categories",
  description:
    "Lists changelog categories in position order (then creation time and ID), with offset paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object(pageQuery),
  response: z.object({
    categories: z.array(category).openapi({
      description: "One page of categories in position order",
    }),
    nextOffset: z.number().nullable().openapi({
      description: "`offset` value for the next page. Null on the last page.",
      example: 50,
    }),
  }),
  responseDescription: "Categories in position order",
  handler: async ({ db, query }) => {
    const { items, nextOffset } = page(
      await db
        .select(columns)
        .from(changelogCategories)
        .orderBy(
          asc(changelogCategories.position),
          asc(changelogCategories.createdAt),
          asc(changelogCategories.id),
        )
        .offset(query.offset)
        .limit(query.limit + 1),
      query,
    );
    return { categories: items, nextOffset };
  },
});

const createCategory = defineQuillsRoute({
  method: "post",
  path: "/changelog/categories",
  operationId: "createQuillsChangelogCategory",
  summary: "Create a changelog category",
  description:
    "Creates a changelog category at the end of the order. Requires the `quills:manage_settings` permission. Records a `changelog.category_created` event.",
  action: "manage_settings",
  body: z.object({
    name,
    color: hexColor.default("#6b7280").openapi({
      description: "Category color as a `#RRGGBB` hex code. Defaults to gray.",
      example: "#3b82f6",
    }),
    segmentIds: idList("segment").optional().openapi(segmentIdsInput),
  }),
  response: category,
  responseDescription: "The created category",
  errors: {
    404: "A segment in `segmentIds` was not found or is deleted",
    409: "A category with this name already exists (names compare case-insensitively)",
  },
  event: categoryEvent("changelog.category_created"),
  handler: async ({ db, body }) => {
    await assertUniqueName(db, body.name);
    await requireSegments(db, body.segmentIds);
    const [next] = await db
      .select({
        position: sql<number>`coalesce(max(${changelogCategories.position}), -1)::int + 1`,
      })
      .from(changelogCategories);
    const [row] = await db
      .insert(changelogCategories)
      .values({
        name: body.name,
        color: body.color,
        segmentIds: body.segmentIds ?? [],
        position: next!.position,
      })
      .onConflictDoNothing()
      .returning(columns);
    if (!row) throw duplicate(body.name);
    return row;
  },
});

const updateCategory = defineQuillsRoute({
  method: "patch",
  path: "/changelog/categories/{categoryId}",
  operationId: "updateQuillsChangelogCategory",
  summary: "Update a changelog category",
  description:
    "Changes the fields that are sent and leaves the others as they are; send at least one. `segmentIds` replaces the stored list. Requires the `quills:manage_settings` permission. Records a `changelog.category_updated` event.",
  action: "manage_settings",
  params,
  body: z
    .object({
      name: name.optional(),
      color: hexColor.optional(),
      segmentIds: idList("segment").optional().openapi(segmentIdsInput),
    })
    .refine(someField, "Change at least one field"),
  response: category,
  responseDescription: "The updated category",
  errors: {
    404: "No category with this ID, or a segment in `segmentIds` was not found or is deleted",
    409: "Another category already has this name (names compare case-insensitively)",
  },
  event: categoryEvent("changelog.category_updated"),
  handler: async ({ db, params, body }) => {
    if (body.name !== undefined)
      await assertUniqueName(db, body.name, params.categoryId);
    await requireSegments(db, body.segmentIds);
    const [row] = await db
      .update(changelogCategories)
      .set({ name: body.name, color: body.color, segmentIds: body.segmentIds })
      .where(eq(changelogCategories.id, params.categoryId))
      .returning(columns);
    if (!row) throw notFound();
    return row;
  },
});

// Entry links cascade with the category.
const deleteCategory = defineQuillsRoute({
  method: "delete",
  path: "/changelog/categories/{categoryId}",
  operationId: "deleteQuillsChangelogCategory",
  summary: "Delete a changelog category",
  description:
    "Permanently deletes a changelog category and removes it from every entry; the entries themselves stay. Requires the `quills:manage_settings` permission. Records a `changelog.category_deleted` event.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted category",
      example: "changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9e",
    }),
  }),
  responseDescription: "The deleted category",
  errors: { 404: "No category with this ID" },
  event: categoryEvent("changelog.category_deleted"),
  handler: async ({ db, params }) => {
    const [row] = await db
      .delete(changelogCategories)
      .where(eq(changelogCategories.id, params.categoryId))
      .returning({ id: changelogCategories.id });
    if (!row) throw notFound();
    return row;
  },
});

const reorderCategories = defineQuillsRoute({
  method: "put",
  path: "/changelog/categories/order",
  operationId: "reorderQuillsChangelogCategories",
  summary: "Reorder all changelog categories",
  description:
    "Sets the order of all changelog categories. Send every category ID exactly once, in the new order; positions become 0, 1, 2 and so on. A partial or stale list changes nothing. Requires the `quills:manage_settings` permission. Records a `changelog.category_reordered` event.",
  action: "manage_settings",
  body: z.object({
    categoryIds: idList("changelog_category")
      .min(1)
      .openapi({
        description: "Every category ID once, first to last. Up to 50 IDs.",
        example: [
          "changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9e",
          "changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9f",
        ],
      }),
  }),
  response: z.object({
    categoryIds: z.array(z.string()).openapi({
      description: "Category IDs in their new order",
      example: [
        "changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9e",
        "changelog_category_01jd3k8m2q5r7t9v1w3x5y7z9f",
      ],
    }),
  }),
  responseDescription: "The new order",
  errors: {
    404: "An ID in `categoryIds` is not a category of this workspace",
    409: "The list leaves out a category or is otherwise stale",
  },
  event: ({ workspaceId, body }) => ({
    type: "changelog.category_reordered",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { count: String(body.categoryIds.length) },
  }),
  handler: async ({ db, body: { categoryIds } }) => {
    const rows = await db
      .select({ id: changelogCategories.id })
      .from(changelogCategories)
      .for("update");
    checkOrder(
      categoryIds,
      rows.map((row) => row.id),
    );
    await db
      .update(changelogCategories)
      .set({ position: positionCase(changelogCategories.id, categoryIds) })
      .where(inArray(changelogCategories.id, categoryIds));
    return { categoryIds };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...reorderCategories)
  .openapi(...listCategories)
  .openapi(...createCategory)
  .openapi(...updateCategory)
  .openapi(...deleteCategory);
