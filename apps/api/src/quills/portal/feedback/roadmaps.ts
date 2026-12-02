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
import { apiRouter, nullableResponseTimestamp, z } from "../../../openapi";
import {
  boards,
  roadmapColumns,
  roadmaps,
} from "../../../database/quills/schema/boards";
import {
  postTagAssignments,
  posts,
} from "../../../database/quills/schema/posts";
import { userSegments } from "../../../database/quills/schema/segments";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { bucketsBetween, parseBucket } from "../../feedback/roadmap-buckets";
import {
  columnFields,
  roadmapById,
  roadmapNotFound,
  roadmapParams,
} from "../../feedback/roadmaps";
import {
  postVisible,
  shownVotes,
  viewerFor,
  visibleBoards,
  type Viewer,
} from "./viewer";
import { postSearch } from "../../feedback/post-search";
import {
  bucket,
  column,
  listRoadmapsResponse,
  roadmapPostsQuery,
} from "./roadmaps-schema";

// Public roadmaps (audience: "portal"). A team roadmap never shows; a segment roadmap shows only
// to a signed-in member of one of its segments. The admin filter and segment IDs stay server-side.
// While the portal roadmap tab is off, both routes answer 404 as for a missing roadmap.

type Roadmap = Awaited<ReturnType<typeof roadmapById>>;
const errors = {
  403: "The account is blocked or the portal's access rules do not admit the caller",
  404: "The roadmap does not exist or the caller cannot see it, the status is not one of its columns, the portal's roadmap tab is off, or the portal is off",
};

const seesRoadmap = (
  viewer: Viewer,
  roadmap: Pick<Roadmap, "visibility" | "visibleSegmentIds">,
) =>
  roadmap.visibility === "public" ||
  (roadmap.visibility === "segment" &&
    viewer.signedIn &&
    (roadmap.visibleSegmentIds ?? []).some((id) =>
      viewer.segmentIds.includes(id),
    ));

/** The roadmap's stored filter, as the teammate roadmap posts route applies it. */
function baseFilter(db: Database, { baseFilter: f }: Roadmap): SQL[] {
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

const columnOf = ({
  roadmapId: _,
  ...rest
}: z.input<typeof column> & { roadmapId: string }) => rest;

const listRoadmaps = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/portal/roadmaps",
  operationId: "listQuillsPortalRoadmaps",
  summary: "List the roadmaps that the caller may see, with their columns",
  description:
    "Lists the live public roadmaps, and the segment roadmaps whose segments include the signed-in caller, in position order with their columns. Team roadmaps never show. 404 while the portal's roadmap tab is off. Works without sign-in; a session cookie signs the caller in. 403 when a private portal does not admit the caller.",
  action: "read",
  response: listRoadmapsResponse,
  responseDescription: "Roadmaps in position order",
  errors,
  handler: async ({ db, caller }) => {
    const viewer = await viewerFor(db, "portal", caller);
    if (!viewer.tabs.roadmap) throw roadmapNotFound();
    // ponytail: every live roadmap per request; a workspace keeps a handful.
    const rows = (
      await db
        .select({
          id: roadmaps.id,
          name: roadmaps.name,
          slug: roadmaps.slug,
          description: roadmaps.description,
          type: roadmaps.type,
          frequency: roadmaps.frequency,
          position: roadmaps.position,
          visibility: roadmaps.visibility,
          visibleSegmentIds: roadmaps.visibleSegmentIds,
        })
        .from(roadmaps)
        .where(isNull(roadmaps.deletedAt))
        .orderBy(asc(roadmaps.position), asc(roadmaps.id))
    ).filter((row) => seesRoadmap(viewer, row));
    const columns = rows.length
      ? await db
          .select(columnFields)
          .from(roadmapColumns)
          .where(
            inArray(
              roadmapColumns.roadmapId,
              rows.map((r) => r.id),
            ),
          )
          .orderBy(asc(roadmapColumns.position), asc(roadmapColumns.id))
      : [];
    return {
      roadmaps: rows.map(({ visibility: _, visibleSegmentIds: __, ...r }) => ({
        ...r,
        columns: columns.filter((c) => c.roadmapId === r.id).map(columnOf),
      })),
    };
  },
});

const listRoadmapPosts = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/portal/roadmaps/{roadmapId}/posts",
  operationId: "listQuillsPortalRoadmapPosts",
  summary: "List the posts of a roadmap column or date bucket",
  description:
    "Lists one page of the unmerged posts on a roadmap that the caller may see and that match the roadmap's stored filter. A column roadmap returns the posts of every column, or of the column that statusId names. A date roadmap returns all its posts, or those whose ETA falls in bucketId; it also returns its buckets on the first page without bucketId, and null on other pages. Offset pagination. 404 while the portal's roadmap tab is off. Works without sign-in; a session cookie signs the caller in. 403 when a private portal does not admit the caller.",
  action: "read",
  params: roadmapParams,
  query: roadmapPostsQuery,
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post ID",
            example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
          }),
          title: z.string().openapi({
            description: "Post title",
            example: "Dark mode for the dashboard",
          }),
          voteCount: z.number().optional().openapi({
            description:
              "Number of counted votes. Left out when the post's board hides vote counts.",
            example: 17,
          }),
          commentCount: z.number().openapi({
            description: "Comment count stored on the post",
            example: 4,
          }),
          statusId: z.string().nullable().openapi({
            description: "The post's status ID. Null: no status.",
            example: "post_status_01m8rxmftrfzvv1w9k18evzkhr",
          }),
          eta: nullableResponseTimestamp.openapi({
            description:
              "Expected delivery date that the team set. Null: none.",
            example: "2026-12-15T00:00:00.000Z",
          }),
          board: z
            .object({
              id: z.string().openapi({
                description: "Board ID",
                example: "board_01m8rxmftrfzvv1w9eq8gdrwzq",
              }),
              name: z.string().openapi({
                description: "Board name",
                example: "Feature requests",
              }),
              slug: z.string().openapi({
                description: "Board slug",
                example: "feature-requests",
              }),
            })
            .openapi({ description: "The board that holds the post" }),
        }),
      )
      .openapi({ description: "Posts in the requested order" }),
    total: z.number().openapi({
      description: "Number of posts that match the filters, across all pages",
      example: 37,
    }),
    hasMore: z
      .boolean()
      .openapi({ description: "Whether another page follows this one" }),
    buckets: z.array(bucket).nullable().openapi({
      description:
        "Date roadmap, first page without bucketId: every bucket from the earliest to the latest post ETA (always including the current period, at most 50 periods each side of it), then the no-ETA bucket. Null otherwise.",
    }),
  }),
  responseDescription: "One page of roadmap posts",
  errors,
  handler: async ({ db, caller, params, query }) => {
    const viewer = await viewerFor(db, "portal", caller);
    if (!viewer.tabs.roadmap) throw roadmapNotFound();
    const roadmap = await roadmapById(db, params.roadmapId);
    if (!seesRoadmap(viewer, roadmap)) throw roadmapNotFound();
    const statuses = roadmap.columns.map((c) => c.statusId);
    if (query.statusId && !statuses.includes(query.statusId))
      throw new HTTPException(404, { message: "Status not found" });
    const boardList = await visibleBoards(db, viewer);
    const frequency = roadmap.frequency ?? "monthly";
    const member = [
      isNull(posts.canonicalPostId),
      postVisible(
        viewer,
        boardList.map((b) => b.id),
      ),
      ...baseFilter(db, roadmap),
    ];
    const conditions = [...member];
    if (roadmap.type === "column")
      conditions.push(
        inArray(posts.statusId, query.statusId ? [query.statusId] : statuses),
      );
    else if (query.bucketId) {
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
      items: rows.slice(0, query.limit).map(({ voteCount, ...row }) => ({
        ...row,
        ...shownVotes(
          boardList.find((b) => b.id === row.board.id),
          voteCount,
        ),
      })),
      total: total!.n,
      hasMore: rows.length > query.limit,
      buckets,
    };
  },
});

export default apiRouter()
  .openapi(...listRoadmaps)
  .openapi(...listRoadmapPosts);
