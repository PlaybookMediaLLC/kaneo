import { and, asc, eq, isNull, or } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PrincipalId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { postViews } from "../../database/quills/schema/post-views";
import { defineQuillsRoute } from "../framework/define-route";
import { page, pageQuery } from "./schemas";

// A saved view stores inbox filters; running it goes through the post list, which authorizes every post.
const SORTS = [
  "newest",
  "oldest",
  "votes",
  "priority",
  "rice",
  "trending",
  "stale",
] as const;
const values = z.array(z.string().min(1).max(100)).max(50).optional();
const date = z.string().min(1).max(40).optional();
/** One description per saved filter key, shared by the request and the response. */
const filterDocs = {
  status: "Saved status filter values, at most 50",
  board: "Saved board filter values, at most 50",
  tags: "Saved tag filter values, at most 50",
  segmentIds: "Saved customer segment IDs, at most 50",
  owner: "Saved owner filter value",
  responded:
    "Saved team-response filter. `responded`: posts the team has answered. `unresponded`: posts without a team answer.",
  minVotes: "Saved minimum vote count",
  minComments: "Saved minimum comment count",
  hasDuplicates:
    "Saved filter for posts with merged duplicates; only `true` is stored",
  showDeleted: "Saved filter for deleted posts; only `true` is stored",
  sort: "Saved sort order: `newest`, `oldest`, `votes`, `priority`, `rice`, `trending` or `stale`",
  dateFrom: "Saved start of the creation date range, as the client stored it",
  dateTo: "Saved end of the creation date range, as the client stored it",
  updatedBefore: "Saved last-changed-before bound, as the client stored it",
};
const filtersInput = z
  .object({
    status: values.openapi({ description: filterDocs.status }),
    board: values.openapi({ description: filterDocs.board }),
    tags: values.openapi({ description: filterDocs.tags }),
    segmentIds: values.openapi({ description: filterDocs.segmentIds }),
    owner: z
      .string()
      .min(1)
      .max(64)
      .optional()
      .openapi({ description: filterDocs.owner }),
    responded: z
      .enum(["responded", "unresponded"])
      .optional()
      .openapi({ description: filterDocs.responded }),
    minVotes: z
      .number()
      .int()
      .min(0)
      .max(1000000)
      .optional()
      .openapi({ description: filterDocs.minVotes, example: 10 }),
    minComments: z
      .number()
      .int()
      .min(0)
      .max(1000000)
      .optional()
      .openapi({ description: filterDocs.minComments, example: 2 }),
    hasDuplicates: z
      .literal(true)
      .optional()
      .openapi({ description: filterDocs.hasDuplicates }),
    showDeleted: z
      .literal(true)
      .optional()
      .openapi({ description: filterDocs.showDeleted }),
    sort: z.enum(SORTS).optional().openapi({ description: filterDocs.sort }),
    dateFrom: date.openapi({
      description: filterDocs.dateFrom,
      example: "2026-11-01",
    }),
    dateTo: date.openapi({
      description: filterDocs.dateTo,
      example: "2026-11-30",
    }),
    updatedBefore: date.openapi({
      description: filterDocs.updatedBefore,
      example: "2026-10-01",
    }),
  })
  .strict()
  .openapi({
    description:
      "Inbox filters to save; unknown keys are rejected. The server stores them as given and does not run them: a client restores them into the post list, which applies its own checks.",
  });
const strings = z.array(z.string()).optional();
const view = z
  .object({
    id: z.string().openapi({
      description: "Saved view ID",
      example: "post_view_01jd3kq4e6g8j0m2p4r6t8w0y2",
    }),
    name: z.string().openapi({
      description: "View name",
      example: "Enterprise asks",
    }),
    isShared: z.boolean().openapi({
      description:
        "Whether every teammate sees the view; false for a view only its creator sees",
    }),
    mine: z.boolean().openapi({
      description: "Whether the caller created the view",
    }),
    filters: z
      .object({
        status: strings.openapi({ description: filterDocs.status }),
        board: strings.openapi({ description: filterDocs.board }),
        tags: strings.openapi({ description: filterDocs.tags }),
        segmentIds: strings.openapi({ description: filterDocs.segmentIds }),
        owner: z.string().optional().openapi({ description: filterDocs.owner }),
        responded: z
          .enum(["responded", "unresponded"])
          .optional()
          .openapi({ description: filterDocs.responded }),
        minVotes: z
          .number()
          .optional()
          .openapi({ description: filterDocs.minVotes, example: 10 }),
        minComments: z
          .number()
          .optional()
          .openapi({ description: filterDocs.minComments, example: 2 }),
        hasDuplicates: z
          .boolean()
          .optional()
          .openapi({ description: filterDocs.hasDuplicates }),
        showDeleted: z
          .boolean()
          .optional()
          .openapi({ description: filterDocs.showDeleted }),
        sort: z
          .enum(SORTS)
          .optional()
          .openapi({ description: filterDocs.sort }),
        dateFrom: z.string().optional().openapi({
          description: filterDocs.dateFrom,
          example: "2026-11-01",
        }),
        dateTo: z.string().optional().openapi({
          description: filterDocs.dateTo,
          example: "2026-11-30",
        }),
        updatedBefore: z.string().optional().openapi({
          description: filterDocs.updatedBefore,
          example: "2026-10-01",
        }),
      })
      .openapi({ description: "The saved inbox filters, as stored" }),
  })
  .openapi("QuillsPostView");
const columns = {
  id: postViews.id,
  name: postViews.name,
  isShared: postViews.isShared,
  filters: postViews.filters,
  createdBy: postViews.createdByPrincipalId,
};
/** Shared views and the caller's own private views. */
const visibleTo = (principalId: PrincipalId) =>
  and(
    isNull(postViews.deletedAt),
    or(
      eq(postViews.isShared, true),
      eq(postViews.createdByPrincipalId, principalId),
    ),
  );
const toView = (
  {
    createdBy,
    ...row
  }: { createdBy: string | null } & Omit<z.input<typeof view>, "mine">,
  principalId: string,
) => ({ ...row, mine: createdBy === principalId });

const listViews = defineQuillsRoute({
  method: "get",
  path: "/post-views",
  operationId: "listQuillsPostViews",
  summary: "List saved post views",
  description:
    "Lists shared views and the caller's own private views, sorted by name, with offset paging. Deleted views and other teammates' private views are left out. Requires the `quills:read` permission.",
  action: "read",
  query: z.object(pageQuery),
  response: z.object({
    views: z.array(view).openapi({ description: "Saved views of this page" }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page; null when this is the last page",
      example: 50,
    }),
  }),
  responseDescription: "One page of saved views",
  handler: async ({ db, actor, query }) => {
    const { items, nextOffset } = page(
      await db
        .select(columns)
        .from(postViews)
        .where(visibleTo(actor.principalId))
        .orderBy(asc(postViews.name), asc(postViews.id))
        .offset(query.offset)
        .limit(query.limit + 1),
      query,
    );
    return {
      views: items.map((row) => toView(row, actor.principalId)),
      nextOffset,
    };
  },
});

const createView = defineQuillsRoute({
  method: "post",
  path: "/post-views",
  operationId: "createQuillsPostView",
  summary: "Save a post view",
  description:
    "Saves a named set of inbox filters, owned by the caller. Names need not be unique. Requires the `quills:create` permission. Records a `post_view.created` event.",
  action: "create",
  body: z.object({
    name: z.string().trim().min(1).max(80).openapi({
      description: "View name, 1 to 80 characters after trimming",
      example: "Enterprise asks",
    }),
    filters: filtersInput,
    isShared: z.boolean().optional().openapi({
      description:
        "Whether every teammate sees the view. Default true; false keeps it private to the caller.",
    }),
  }),
  response: view,
  responseDescription: "The saved view",
  event: (_input, result) => ({
    type: "post_view.created",
    entityType: "post_view",
    entityId: result.id,
  }),
  handler: async ({ db, actor, body }) => {
    const [row] = await db
      .insert(postViews)
      .values({
        name: body.name,
        filters: body.filters,
        isShared: body.isShared ?? true,
        createdByPrincipalId: actor.principalId,
      })
      .returning(columns);
    return toView(row!, actor.principalId);
  },
});

// Soft delete, so a removed view keeps its history. Another teammate's private view is not found.
const deleteView = defineQuillsRoute({
  method: "delete",
  path: "/post-views/{viewId}",
  operationId: "deleteQuillsPostView",
  summary: "Delete a saved post view",
  description:
    "Soft-deletes a saved view. Requires the `quills:update` permission; another teammate's shared view also needs `quills:delete` (403 otherwise). Records a `post_view.deleted` event.",
  action: "update",
  callerActions: true,
  params: z.object({
    viewId: flexibleToTypeIdSchema("post_view").openapi({
      description: "Saved view ID, as a TypeID or a UUID",
      example: "post_view_01jd3kq4e6g8j0m2p4r6t8w0y2",
    }),
  }),
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted view",
      example: "post_view_01jd3kq4e6g8j0m2p4r6t8w0y2",
    }),
  }),
  responseDescription: "The deleted view",
  errors: {
    404: "View not found, already deleted, or another teammate's private view",
  },
  event: ({ params }) => ({
    type: "post_view.deleted",
    entityType: "post_view",
    entityId: params.viewId,
  }),
  handler: async ({ db, actor, params, actions }) => {
    const [view] = await db
      .select({ createdBy: postViews.createdByPrincipalId })
      .from(postViews)
      .where(
        and(eq(postViews.id, params.viewId), visibleTo(actor.principalId)),
      );
    if (!view) throw new HTTPException(404, { message: "View not found" });
    if (view.createdBy !== actor.principalId && !actions.has("delete"))
      throw new HTTPException(403, {
        message: "Deleting another teammate's view needs the delete action",
      });
    const [row] = await db
      .update(postViews)
      .set({ deletedAt: new Date() })
      .where(and(eq(postViews.id, params.viewId), visibleTo(actor.principalId)))
      .returning({ id: postViews.id });
    if (!row) throw new HTTPException(404, { message: "View not found" });
    return row;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listViews)
  .openapi(...createView)
  .openapi(...deleteView);
