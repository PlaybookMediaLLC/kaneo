import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  max,
  min,
  type SQL,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { postTagAssignments, posts } from "../../database/quills/schema/posts";
import { userSegments } from "../../database/quills/schema/segments";
import { defineQuillsRoute } from "../framework/define-route";
import { bucketsBetween, parseBucket } from "./roadmap-buckets";
import { roadmapById, roadmapParams, type Db } from "./roadmaps";
import { pageQuery } from "./schemas";
import { loadProjects, visiblePost } from "./visibility";
import { postSearch } from "./post-search";

type Roadmap = Awaited<ReturnType<typeof roadmapById>>;

/** The roadmap's stored filter. Admin-defined, so it is not limited to public tags. */
function baseFilter(db: Db, { baseFilter: f }: Roadmap): SQL[] {
  const conditions: SQL[] = [];
  if (f.statusIds?.length)
    conditions.push(inArray(posts.statusId, f.statusIds));
  if (f.boardIds?.length) conditions.push(inArray(posts.boardId, f.boardIds));
  if (f.tagIds?.length)
    conditions.push(
      inArray(
        posts.id,
        db
          .select({ id: postTagAssignments.postId })
          .from(postTagAssignments)
          .where(inArray(postTagAssignments.tagId, f.tagIds)),
      ),
    );
  if (f.segmentIds?.length)
    conditions.push(
      inArray(
        posts.principalId,
        db
          .select({ id: userSegments.principalId })
          .from(userSegments)
          .where(inArray(userSegments.segmentId, f.segmentIds)),
      ),
    );
  return conditions;
}

const bucket = z.object({
  id: z.string().openapi({
    description:
      "Bucket ID to pass as `bucketId`: `YYYY-MM` for monthly, `YYYY-Qn` for quarterly, `YYYY-Hn` for semiannual roadmaps, or `no-eta` for posts without an ETA",
    example: "2026-Q4",
  }),
  label: z.string().openapi({
    description: "Display label of the bucket, in English",
    example: "Q4 2026",
  }),
  start: z.string().nullable().openapi({
    description:
      "Start of the bucket, inclusive, as an ISO 8601 UTC timestamp. Null for the `no-eta` bucket.",
    example: "2026-10-01T00:00:00.000Z",
  }),
  end: z.string().nullable().openapi({
    description:
      "End of the bucket, exclusive, as an ISO 8601 UTC timestamp. Null for the `no-eta` bucket.",
    example: "2027-01-01T00:00:00.000Z",
  }),
  targetMonth: z.string().nullable().openapi({
    description:
      "First day of the bucket's last month, as an ISO 8601 UTC timestamp. Null for the `no-eta` bucket.",
    example: "2026-12-01T00:00:00.000Z",
  }),
  noEta: z.boolean().openapi({
    description: "True only for the `no-eta` bucket of posts without an ETA",
  }),
});

const listRoadmapPosts = defineQuillsRoute({
  method: "get",
  path: "/roadmaps/{roadmapId}/posts",
  operationId: "listQuillsRoadmapPosts",
  summary: "List the posts of a roadmap column or date bucket",
  description:
    "Lists the posts that a roadmap shows, filtered by its stored base filter. On a column roadmap, posts in the statuses of its columns, or of one column with `statusId`; on a date roadmap, every matching post, or one date bucket with `bucketId`. Only posts that the caller may see: boards linked to projects need access to one of them, and deleted, merged and test-customer posts are left out. A date roadmap returns its buckets on the first page without bucketId; other pages return null. The bucket list runs from the earliest to the latest ETA, always includes the current period, stops 50 periods either side of now, and ends with `no-eta`. A bucket ID that does not fit the roadmap's frequency answers 400. Uses offset paging with `hasMore`. Requires the `quills:read` permission.",
  action: "read",
  params: roadmapParams,
  query: z.object({
    statusId: flexibleToTypeIdSchema("post_status").optional().openapi({
      description:
        "Column roadmap: only posts in this status. A status without a column on the roadmap gives an empty list.",
      example: "post_status_03m8n0q4s6v9w1x3y5z7a9b2c4",
    }),
    bucketId: z.string().max(20).optional().openapi({
      description:
        "Date roadmap: only posts whose ETA falls in this bucket, by its `id` from `buckets` (`YYYY-MM`, `YYYY-Qn`, `YYYY-Hn` or `no-eta`). Ignored on a column roadmap.",
      example: "2026-Q4",
    }),
    search: z.string().trim().min(1).max(200).optional().openapi({
      description: "Only posts that match this text search",
      example: "dark mode",
    }),
    sort: z.enum(["votes", "newest", "oldest"]).default("votes").openapi({
      description:
        "Order of the posts. `votes` (the default): most votes first. `newest`: newest first. `oldest`: oldest first. With `votes`, posts with the same count are newest first.",
    }),
    ...pageQuery,
  }),
  load: loadProjects,
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post ID",
            example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
          }),
          title: z
            .string()
            .openapi({ description: "Post title", example: "Dark mode" }),
          voteCount: z.number().openapi({
            description: "Number of votes on the post",
            example: 37,
          }),
          commentCount: z.number().openapi({
            description: "Number of comments on the post",
            example: 5,
          }),
          statusId: z.string().nullable().openapi({
            description: "ID of the post's status, or null when it has none",
            example: "post_status_03m8n0q4s6v9w1x3y5z7a9b2c4",
          }),
          eta: nullableResponseTimestamp.openapi({
            description:
              "Expected delivery date of the post, or null when none is set",
            example: "2026-12-15T00:00:00.000Z",
          }),
          board: z
            .object({
              id: z.string().openapi({
                description: "Board ID",
                example: "board_01jd3k8m2q5r7t9v1w3x5y7z9a",
              }),
              name: z.string().openapi({
                description: "Board name",
                example: "Feature requests",
              }),
              slug: z.string().openapi({
                description: "URL slug of the board",
                example: "feature-requests",
              }),
            })
            .openapi({ description: "The board that the post is on" }),
        }),
      )
      .openapi({ description: "Posts on this page, in the requested order" }),
    total: z.number().openapi({
      description:
        "Number of posts that match the roadmap, column or bucket, and search, across all pages",
      example: 128,
    }),
    hasMore: z.boolean().openapi({
      description:
        "Whether another page follows; request it with a larger `offset`",
    }),
    buckets: z.array(bucket).nullable().openapi({
      description:
        "Date roadmap, first page without `bucketId`: the date buckets in time order, ending with `no-eta`. Null otherwise.",
    }),
  }),
  responseDescription: "One page of visible roadmap posts",
  errors: { 404: "Roadmap not found or deleted" },
  handler: async ({ db, params, query, loaded }) => {
    const roadmap = await roadmapById(db, params.roadmapId);
    const frequency = roadmap.frequency ?? "monthly";
    const member = [
      isNull(posts.canonicalPostId),
      visiblePost(loaded),
      ...baseFilter(db, roadmap),
    ];
    const conditions = [...member];
    if (roadmap.type === "column") {
      const statuses = roadmap.columns.map((c) => c.statusId);
      conditions.push(
        inArray(
          posts.statusId,
          query.statusId
            ? statuses.filter((id) => id === query.statusId)
            : statuses,
        ),
      );
    } else if (query.bucketId) {
      const range = parseBucket(query.bucketId, frequency);
      if (!range)
        throw new HTTPException(400, {
          message: "Invalid roadmap date bucket",
        });
      conditions.push(
        range.noEta
          ? isNull(posts.eta)
          : and(
              gte(posts.eta, new Date(range.start!)),
              lt(posts.eta, new Date(range.end!)),
            )!,
      );
    }
    if (query.search) conditions.push(postSearch(query.search));
    const where = and(...conditions);
    const rows = await db
      .select({
        id: posts.id,
        title: posts.title,
        voteCount: posts.voteCount,
        commentCount: posts.commentCount,
        statusId: posts.statusId,
        eta: posts.eta,
        board: { id: boards.id, name: boards.name, slug: boards.slug },
      })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(where)
      .orderBy(
        query.sort === "newest"
          ? desc(posts.createdAt)
          : query.sort === "oldest"
            ? asc(posts.createdAt)
            : desc(posts.voteCount),
        desc(posts.createdAt),
        asc(posts.id),
      )
      .offset(query.offset)
      .limit(query.limit + 1);
    const [total] = await db.select({ n: count() }).from(posts).where(where);
    let buckets = null;
    // The range scans every member post, so only the first page without a bucket pays for it.
    if (roadmap.type === "date" && !query.bucketId && query.offset === 0) {
      const [range] = await db
        .select({ first: min(posts.eta), last: max(posts.eta) })
        .from(posts)
        .where(and(...member));
      buckets = bucketsBetween(
        frequency,
        range?.first ?? null,
        range?.last ?? null,
      );
    }
    return {
      items: rows.slice(0, query.limit),
      total: total!.n,
      hasMore: rows.length > query.limit,
      buckets,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...listRoadmapPosts,
);
