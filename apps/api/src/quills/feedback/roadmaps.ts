import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type {
  BoardId,
  PostStatusId,
  PostTagId,
  RoadmapId,
  SegmentId,
} from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  boards,
  postTags,
  roadmapColumns,
  roadmaps,
} from "../../database/quills/schema/boards";
import { segments } from "../../database/quills/schema/segments";
import { postStatuses } from "../../database/quills/schema/statuses";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import { checkOrder, positionCase, requireAll } from "./id-sets";
import { idList, page, pageQuery, someField } from "./schemas";

export type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const TYPES = ["column", "date"] as const;
const FREQUENCIES = ["monthly", "quarterly", "semiannual"] as const;
const VISIBILITIES = ["public", "team", "segment"] as const;

export const column = z
  .object({
    id: z.string().openapi({
      description: "Roadmap column ID",
      example: "roadmap_col_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    roadmapId: z.string().openapi({
      description: "ID of the roadmap that the column belongs to",
      example: "roadmap_02k7m9p3r5t8v0w2x4y6z8a1b3",
    }),
    statusId: z.string().openapi({
      description: "ID of the post status whose posts the column shows",
      example: "post_status_03m8n0q4s6v9w1x3y5z7a9b2c4",
    }),
    name: z
      .string()
      .openapi({ description: "Column name", example: "In progress" }),
    icon: z.string().nullable().openapi({
      description: "Short icon identifier of the column, or null for none",
    }),
    color: z.string().openapi({
      description: "Column color, such as a hex code",
      example: "#3b82f6",
    }),
    position: z.number().openapi({
      description: "Sort position of the column in its roadmap, lowest first",
      example: 1,
    }),
  })
  .openapi("QuillsRoadmapColumn");
export const columnFields = {
  id: roadmapColumns.id,
  roadmapId: roadmapColumns.roadmapId,
  statusId: roadmapColumns.statusId,
  name: roadmapColumns.name,
  icon: roadmapColumns.icon,
  color: roadmapColumns.color,
  position: roadmapColumns.position,
};
const ids = z.array(z.string()).optional();
const filterNote = {
  statusIds: "Only posts in one of these post statuses",
  boardIds: "Only posts on one of these boards",
  tagIds: "Only posts with at least one of these tags",
  segmentIds: "Only posts whose author is in one of these segments",
};
const filterDescription =
  "Stored filter that limits which posts the roadmap shows. Every list that is present and not empty must match; a post matches a list when it matches any ID in it. It can name internal tags.";
const typeNote =
  "`column`: one column per chosen post status. `date`: posts grouped into date buckets by their ETA; no columns.";
const frequencyNote =
  "Bucket size of a date roadmap. `monthly`: calendar months. `quarterly`: three-month quarters. `semiannual`: half years.";
const visibilityNote =
  "Who sees the roadmap on the portal. `public`: every portal viewer. `team`: teammates only; it never shows on the portal. `segment`: signed-in customers in one of `visibleSegmentIds`.";
const roadmap = z
  .object({
    id: z.string().openapi({
      description: "Roadmap ID",
      example: "roadmap_02k7m9p3r5t8v0w2x4y6z8a1b3",
    }),
    name: z
      .string()
      .openapi({ description: "Roadmap name", example: "Product roadmap" }),
    slug: z.string().openapi({
      description: "URL slug of the roadmap, unique in the workspace",
      example: "product-roadmap",
    }),
    description: z.string().nullable().openapi({
      description: "Roadmap description, or null when it has none",
      example: "What we are working on next",
    }),
    type: z.enum(TYPES).openapi({ description: typeNote }),
    baseFilter: z
      .object({
        statusIds: ids.openapi({
          description: filterNote.statusIds,
          example: ["post_status_03m8n0q4s6v9w1x3y5z7a9b2c4"],
        }),
        boardIds: ids.openapi({
          description: filterNote.boardIds,
          example: ["board_01jd3k8m2q5r7t9v1w3x5y7z9a"],
        }),
        tagIds: ids.openapi({
          description: filterNote.tagIds,
          example: ["post_tag_04n9p1r5t7w0x2y4z6a8b0c3d5"],
        }),
        segmentIds: ids.openapi({
          description: filterNote.segmentIds,
          example: ["segment_05p0q2s6v8x1y3z5a7b9c1d4e6"],
        }),
      })
      .openapi({ description: filterDescription }),
    dateSource: z.enum(["eta"]).nullable().openapi({
      description:
        "Post date that places posts in date buckets: `eta` for a date roadmap, null for a column roadmap",
    }),
    frequency: z
      .enum(FREQUENCIES)
      .nullable()
      .openapi({
        description: `${frequencyNote} Null for a column roadmap.`,
      }),
    visibility: z.enum(VISIBILITIES).openapi({ description: visibilityNote }),
    visibleSegmentIds: z
      .array(z.string())
      .nullable()
      .openapi({
        description:
          "Segment IDs whose signed-in members see a `segment` roadmap. Null for other visibilities.",
        example: ["segment_05p0q2s6v8x1y3z5a7b9c1d4e6"],
      }),
    position: z.number().openapi({
      description: "Sort position among the workspace's roadmaps, lowest first",
      example: 0,
    }),
    columns: z.array(column).openapi({
      description: "Columns in position order. Empty for a date roadmap.",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the roadmap was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "When the roadmap's settings were last changed",
      example: "2026-11-20T09:15:42.000Z",
    }),
  })
  .openapi("QuillsRoadmap");
const fields = {
  id: roadmaps.id,
  name: roadmaps.name,
  slug: roadmaps.slug,
  description: roadmaps.description,
  type: roadmaps.type,
  baseFilter: roadmaps.baseFilter,
  dateSource: roadmaps.dateSource,
  frequency: roadmaps.frequency,
  visibility: roadmaps.visibility,
  visibleSegmentIds: roadmaps.visibleSegmentIds,
  position: roadmaps.position,
  createdAt: roadmaps.createdAt,
  updatedAt: roadmaps.updatedAt,
};

export const roadmapParams = z.object({
  roadmapId: flexibleToTypeIdSchema("roadmap").openapi({
    description: "Roadmap ID",
    example: "roadmap_02k7m9p3r5t8v0w2x4y6z8a1b3",
  }),
});
export const columnInput = {
  statusId: flexibleToTypeIdSchema("post_status").openapi({
    description:
      "ID of a live post status whose posts the column shows. A roadmap has at most one column per status.",
    example: "post_status_03m8n0q4s6v9w1x3y5z7a9b2c4",
  }),
  name: z.string().trim().min(1).max(100).openapi({
    description: "Column name. Leading and trailing spaces are removed.",
    example: "In progress",
  }),
  icon: z.string().trim().max(50).nullable().optional().openapi({
    description:
      "Short icon identifier of the column. Null or an empty string means no icon.",
  }),
  color: z.string().trim().min(1).max(50).openapi({
    description: "Column color, such as a hex code",
    example: "#3b82f6",
  }),
  position: z.number().int().min(0).max(10000).optional().openapi({
    description:
      "Sort position of the column, lowest first. Defaults to the column's index in a roadmap's `columns` list, or to the end when one column is added.",
    example: 1,
  }),
};
type ColumnInput = {
  statusId: PostStatusId;
  name: string;
  icon?: string | null;
  color: string;
  position?: number;
};
const configInput = {
  type: z
    .enum(TYPES)
    .optional()
    .openapi({
      description: `${typeNote} A new roadmap defaults to \`column\`; changing a roadmap to \`date\` removes its columns.`,
    }),
  baseFilter: z
    .object({
      statusIds: idList("post_status")
        .optional()
        .openapi({
          description: `${filterNote.statusIds}. Each must be a live status.`,
          example: ["post_status_03m8n0q4s6v9w1x3y5z7a9b2c4"],
        }),
      boardIds: idList("board")
        .optional()
        .openapi({
          description: `${filterNote.boardIds}. Each must be a live board.`,
          example: ["board_01jd3k8m2q5r7t9v1w3x5y7z9a"],
        }),
      tagIds: idList("post_tag")
        .optional()
        .openapi({
          description: `${filterNote.tagIds}. Each must be a live tag.`,
          example: ["post_tag_04n9p1r5t7w0x2y4z6a8b0c3d5"],
        }),
      segmentIds: idList("segment")
        .optional()
        .openapi({
          description: `${filterNote.segmentIds}. Each must be a live segment.`,
          example: ["segment_05p0q2s6v8x1y3z5a7b9c1d4e6"],
        }),
    })
    .strict()
    .optional()
    .openapi({
      description: `${filterDescription} Replaces the stored filter as a whole; no other keys are allowed.`,
    }),
  frequency: z
    .enum(FREQUENCIES)
    .nullable()
    .optional()
    .openapi({
      description: `${frequencyNote} Only for a date roadmap: a column roadmap with a frequency is rejected. Null or absent keeps the stored value, or \`monthly\` for a new date roadmap.`,
    }),
  visibility: z
    .enum(VISIBILITIES)
    .optional()
    .openapi({
      description: `${visibilityNote} A new roadmap defaults to \`public\`.`,
    }),
  visibleSegmentIds: idList("segment")
    .nullable()
    .optional()
    .openapi({
      description:
        "Segment IDs whose signed-in members see a `segment` roadmap. That visibility needs at least one live segment; other visibilities ignore the list and store null. Absent keeps the stored list.",
      example: ["segment_05p0q2s6v8x1y3z5a7b9c1d4e6"],
    }),
  columns: z.array(z.object(columnInput)).max(50).optional().openapi({
    description:
      "The columns of a column roadmap, replacing every existing column; each status at most once. A date roadmap ignores it. A new column roadmap without it starts with one column per status marked to show on the roadmap.",
  }),
};
type ConfigInput = {
  type?: (typeof TYPES)[number];
  frequency?: (typeof FREQUENCIES)[number] | null;
  visibility?: (typeof VISIBILITIES)[number];
  visibleSegmentIds?: SegmentId[] | null;
  columns?: ColumnInput[];
};

const live = (id: RoadmapId) =>
  and(eq(roadmaps.id, id), isNull(roadmaps.deletedAt));
export const roadmapNotFound = () =>
  new HTTPException(404, { message: "Roadmap not found" });
const bad = (message: string) => new HTTPException(400, { message });

/** A live roadmap with its columns in position order. */
export async function roadmapById(db: Db, id: RoadmapId) {
  const [row] = await db.select(fields).from(roadmaps).where(live(id));
  if (!row) throw roadmapNotFound();
  const columns = await db
    .select(columnFields)
    .from(roadmapColumns)
    .where(eq(roadmapColumns.roadmapId, id))
    .orderBy(asc(roadmapColumns.position), asc(roadmapColumns.id));
  return { ...row, columns };
}

/** The stored type, date source, frequency and audience after applying the input, as the source validates them. */
function resolveConfig(
  input: ConfigInput,
  current?: Pick<
    typeof roadmaps.$inferSelect,
    "type" | "frequency" | "visibility" | "visibleSegmentIds"
  >,
) {
  const type = input.type ?? current?.type ?? "column";
  if (type === "column" && input.frequency)
    throw bad("Column roadmaps cannot have a frequency");
  const visibility = input.visibility ?? current?.visibility ?? "public";
  const visibleSegmentIds =
    visibility === "segment"
      ? input.visibleSegmentIds !== undefined
        ? input.visibleSegmentIds
        : (current?.visibleSegmentIds ?? null)
      : null;
  if (visibility === "segment" && !visibleSegmentIds?.length)
    throw bad("Segment-visible roadmaps need at least one segment");
  const statuses = (input.columns ?? []).map((c) => c.statusId);
  if (new Set(statuses).size !== statuses.length)
    throw bad("Each status can appear only once in a roadmap");
  return {
    type,
    dateSource: type === "date" ? ("eta" as const) : null,
    frequency:
      type === "date"
        ? (input.frequency ?? current?.frequency ?? "monthly")
        : null,
    visibility,
    visibleSegmentIds,
  };
}

/** Every referenced status, board, tag and segment is a live row of this workspace. */
async function requireRefs(
  db: Db,
  refs: {
    statuses: PostStatusId[];
    boards: BoardId[];
    tags: PostTagId[];
    segments: SegmentId[];
  },
) {
  if (refs.statuses.length)
    requireAll(
      refs.statuses,
      await db
        .select({ id: postStatuses.id })
        .from(postStatuses)
        .where(
          and(
            inArray(postStatuses.id, refs.statuses),
            isNull(postStatuses.deletedAt),
          ),
        ),
      "Status",
    );
  if (refs.boards.length)
    requireAll(
      refs.boards,
      await db
        .select({ id: boards.id })
        .from(boards)
        .where(and(inArray(boards.id, refs.boards), isNull(boards.deletedAt))),
      "Board",
    );
  if (refs.tags.length)
    requireAll(
      refs.tags,
      await db
        .select({ id: postTags.id })
        .from(postTags)
        .where(
          and(inArray(postTags.id, refs.tags), isNull(postTags.deletedAt)),
        ),
      "Tag",
    );
  if (refs.segments.length)
    requireAll(
      refs.segments,
      await db
        .select({ id: segments.id })
        .from(segments)
        .where(
          and(inArray(segments.id, refs.segments), isNull(segments.deletedAt)),
        ),
      "Segment",
    );
}

const refsOf = (
  body: {
    baseFilter?: {
      statusIds?: PostStatusId[];
      boardIds?: BoardId[];
      tagIds?: PostTagId[];
      segmentIds?: SegmentId[];
    };
    visibleSegmentIds?: SegmentId[] | null;
  },
  columns: ColumnInput[],
) => ({
  statuses: [
    ...new Set([
      ...(body.baseFilter?.statusIds ?? []),
      ...columns.map((c) => c.statusId),
    ]),
  ],
  boards: body.baseFilter?.boardIds ?? [],
  tags: body.baseFilter?.tagIds ?? [],
  segments: [
    ...new Set([
      ...(body.baseFilter?.segmentIds ?? []),
      ...(body.visibleSegmentIds ?? []),
    ]),
  ],
});

async function replaceColumns(db: Db, id: RoadmapId, columns: ColumnInput[]) {
  await db.delete(roadmapColumns).where(eq(roadmapColumns.roadmapId, id));
  if (columns.length)
    await db.insert(roadmapColumns).values(
      columns.map((c, index) => ({
        roadmapId: id,
        statusId: c.statusId,
        name: c.name,
        icon: c.icon || null,
        color: c.color,
        position: c.position ?? index,
      })),
    );
}

/** A new column roadmap starts with the statuses marked "show on roadmap". */
const defaultColumns = async (db: Db): Promise<ColumnInput[]> =>
  (
    await db
      .select({
        statusId: postStatuses.id,
        name: postStatuses.name,
        color: postStatuses.color,
      })
      .from(postStatuses)
      .where(
        and(
          eq(postStatuses.showOnRoadmap, true),
          isNull(postStatuses.deletedAt),
        ),
      )
      .orderBy(
        sql`array_position(array['active','complete','closed'], ${postStatuses.category})`,
        asc(postStatuses.position),
      )
  ).map((status, position) => ({ ...status, position }));

const listRoadmaps = defineQuillsRoute({
  method: "get",
  path: "/roadmaps",
  operationId: "listQuillsRoadmaps",
  summary: "List roadmaps",
  description:
    "Lists the workspace's live roadmaps with their columns, sorted by position. Includes roadmaps of every visibility. Uses offset paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object(pageQuery),
  response: z.object({
    roadmaps: z.array(roadmap).openapi({
      description: "Roadmaps on this page, sorted by position",
    }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset to request the next page with, or null on the last page",
      example: 50,
    }),
  }),
  responseDescription: "Roadmaps in position order",
  handler: async ({ db, query }) => {
    const { items, nextOffset } = page(
      await db
        .select(fields)
        .from(roadmaps)
        .where(isNull(roadmaps.deletedAt))
        .orderBy(asc(roadmaps.position), asc(roadmaps.id))
        .offset(query.offset)
        .limit(query.limit + 1),
      query,
    );
    const columns = items.length
      ? await db
          .select(columnFields)
          .from(roadmapColumns)
          .where(
            inArray(
              roadmapColumns.roadmapId,
              items.map((r) => r.id),
            ),
          )
          .orderBy(asc(roadmapColumns.position), asc(roadmapColumns.id))
      : [];
    return {
      roadmaps: items.map((r) => ({
        ...r,
        columns: columns.filter((c) => c.roadmapId === r.id),
      })),
      nextOffset,
    };
  },
});

const getRoadmap = defineQuillsRoute({
  method: "get",
  path: "/roadmaps/{roadmapId}",
  operationId: "getQuillsRoadmap",
  summary: "Get a roadmap",
  description:
    "Gets one live roadmap with its settings and columns in position order. Requires the `quills:read` permission.",
  action: "read",
  params: roadmapParams,
  response: roadmap,
  responseDescription: "The roadmap and its columns",
  errors: { 404: "Roadmap not found or deleted" },
  handler: ({ db, params }) => roadmapById(db, params.roadmapId),
});

const createRoadmap = defineQuillsRoute({
  method: "post",
  path: "/roadmaps",
  operationId: "createQuillsRoadmap",
  summary: "Create a roadmap",
  description:
    "Creates a roadmap at the end of the roadmap order. A column roadmap without `columns` starts with one column per live status marked to show on the roadmap, by category, then position. A date roadmap gets no columns and buckets posts by ETA. Every status, board, tag and segment that the body names must be live in the workspace. Records a `roadmap.created` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    name: z.string().trim().min(1).max(100).openapi({
      description: "Roadmap name. Leading and trailing spaces are removed.",
      example: "Product roadmap",
    }),
    slug: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9-]+$/, "Use lowercase letters, digits and hyphens")
      .openapi({
        description:
          "URL slug of the roadmap: lowercase letters, digits and hyphens, unique in the workspace. It cannot be changed later.",
        example: "product-roadmap",
      }),
    description: z.string().trim().max(500).optional().openapi({
      description: "Roadmap description. An empty string stores none.",
      example: "What we are working on next",
    }),
    ...configInput,
  }),
  response: roadmap,
  responseDescription: "The created roadmap",
  errors: {
    404: "A status, board, tag or segment in the body was not found or is deleted",
    409: "A roadmap with this slug exists",
  },
  event: (_input, result) => ({
    type: "roadmap.created",
    entityType: "roadmap",
    entityId: result.id,
  }),
  handler: async ({ db, body }) => {
    const config = resolveConfig(body);
    const columns =
      config.type === "column"
        ? (body.columns ?? (await defaultColumns(db)))
        : [];
    await requireRefs(db, refsOf(body, columns));
    const [next] = await db
      .select({
        position: sql<number>`coalesce(max(${roadmaps.position}), -1)::int + 1`,
      })
      .from(roadmaps);
    const [row] = await db
      .insert(roadmaps)
      .values({
        name: body.name,
        slug: body.slug,
        description: body.description || null,
        baseFilter: body.baseFilter ?? {},
        ...config,
        position: next!.position,
      })
      .onConflictDoNothing()
      .returning({ id: roadmaps.id });
    if (!row)
      throw new HTTPException(409, {
        message: `A roadmap with slug "${body.slug}" already exists`,
      });
    await replaceColumns(db, row.id, columns);
    return roadmapById(db, row.id);
  },
});

const updateRoadmap = defineQuillsRoute({
  method: "patch",
  path: "/roadmaps/{roadmapId}",
  operationId: "updateQuillsRoadmap",
  summary: "Update a roadmap",
  description:
    "Changes the fields that the body names; at least one is required. The slug cannot be changed. A `columns` list replaces every column; without it, a column roadmap keeps its columns. A date roadmap has no columns, so changing the type to `date` removes them. Every status, board, tag and segment that the body names must be live in the workspace. Records a `roadmap.updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params: roadmapParams,
  body: z
    .object({
      name: z.string().trim().min(1).max(100).optional().openapi({
        description:
          "New roadmap name. Leading and trailing spaces are removed.",
        example: "Product roadmap",
      }),
      description: z.string().trim().max(500).nullable().optional().openapi({
        description:
          "New roadmap description. Null or an empty string removes it.",
        example: "What we are working on next",
      }),
      ...configInput,
    })
    .refine(someField, "Change at least one field"),
  response: roadmap,
  responseDescription: "The updated roadmap",
  errors: {
    404: "Roadmap not found or deleted, or a status, board, tag or segment in the body was not found",
  },
  event: ({ params }) => ({
    type: "roadmap.updated",
    entityType: "roadmap",
    entityId: params.roadmapId,
  }),
  handler: async ({ db, params: { roadmapId }, body }) => {
    const [current] = await db
      .select({
        type: roadmaps.type,
        frequency: roadmaps.frequency,
        visibility: roadmaps.visibility,
        visibleSegmentIds: roadmaps.visibleSegmentIds,
      })
      .from(roadmaps)
      .where(live(roadmapId))
      .for("update");
    if (!current) throw roadmapNotFound();
    const config = resolveConfig(body, current);
    const columns = config.type === "column" ? (body.columns ?? []) : [];
    await requireRefs(db, refsOf(body, columns));
    await db
      .update(roadmaps)
      .set({
        name: body.name,
        description:
          body.description === undefined ? undefined : body.description || null,
        baseFilter: body.baseFilter,
        ...config,
        updatedAt: new Date(),
      })
      .where(live(roadmapId));
    if (config.type === "date" || body.columns)
      await replaceColumns(db, roadmapId, columns);
    return roadmapById(db, roadmapId);
  },
});

const deleteRoadmap = defineQuillsRoute({
  method: "delete",
  path: "/roadmaps/{roadmapId}",
  operationId: "deleteQuillsRoadmap",
  summary: "Delete a roadmap",
  description:
    "Soft-deletes a roadmap. Its posts are not changed. Records a `roadmap.deleted` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params: roadmapParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted roadmap",
      example: "roadmap_02k7m9p3r5t8v0w2x4y6z8a1b3",
    }),
  }),
  responseDescription: "The deleted roadmap",
  errors: { 404: "Roadmap not found or already deleted" },
  event: ({ params }) => ({
    type: "roadmap.deleted",
    entityType: "roadmap",
    entityId: params.roadmapId,
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .update(roadmaps)
      .set({ deletedAt: new Date() })
      .where(live(params.roadmapId))
      .returning({ id: roadmaps.id });
    if (!row) throw roadmapNotFound();
    return row;
  },
});

const reorderRoadmaps = defineQuillsRoute({
  method: "put",
  path: "/roadmaps/order",
  operationId: "reorderQuillsRoadmaps",
  summary: "Reorder all roadmaps",
  description:
    "Sets the position of every live roadmap: each roadmap's position becomes its 0-based index in `roadmapIds`. Send every live roadmap ID once, in the new order. A partial or stale list changes nothing. Records a `roadmap.reordered` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    roadmapIds: idList("roadmap")
      .min(1)
      .openapi({
        description: "Every live roadmap ID exactly once, in the new order",
        example: [
          "roadmap_02k7m9p3r5t8v0w2x4y6z8a1b3",
          "roadmap_06q1r3t7w9y2z4a6b8c0d2e5f7",
        ],
      }),
  }),
  response: z.object({
    roadmapIds: z.array(z.string()).openapi({
      description: "The roadmap IDs in their new order",
      example: [
        "roadmap_02k7m9p3r5t8v0w2x4y6z8a1b3",
        "roadmap_06q1r3t7w9y2z4a6b8c0d2e5f7",
      ],
    }),
  }),
  responseDescription: "The new order",
  errors: {
    404: "A roadmap ID is unknown or deleted",
    409: "The list leaves out a live roadmap",
  },
  event: ({ workspaceId, body }) => ({
    type: "roadmap.reordered",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { count: String(body.roadmapIds.length) },
  }),
  handler: async ({ db, body: { roadmapIds } }) => {
    const rows = await db
      .select({ id: roadmaps.id })
      .from(roadmaps)
      .where(isNull(roadmaps.deletedAt))
      .for("update");
    checkOrder(
      roadmapIds,
      rows.map((row) => row.id),
    );
    await db
      .update(roadmaps)
      .set({ position: positionCase(roadmaps.id, roadmapIds) })
      .where(inArray(roadmaps.id, roadmapIds));
    return { roadmapIds };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...reorderRoadmaps)
  .openapi(...listRoadmaps)
  .openapi(...getRoadmap)
  .openapi(...createRoadmap)
  .openapi(...updateRoadmap)
  .openapi(...deleteRoadmap);
