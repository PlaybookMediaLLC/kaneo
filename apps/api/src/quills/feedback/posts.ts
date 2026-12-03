import {
  and,
  asc,
  count,
  desc,
  gte,
  eq,
  inArray,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  attachment,
  attachmentFields,
  readAttachments,
} from "../portal/feedback/attachments";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import type { TypeId } from "@kaneo/ids";
import { assertQuillsItemShare } from "../framework/item-share-access";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { postActivity } from "../../database/quills/schema/activity";
import { principal } from "../../database/quills/schema/auth";
import { boards, postTags } from "../../database/quills/schema/boards";
import { postSubscriptions } from "../../database/quills/schema/notifications";
import {
  postEditHistory,
  posts,
  postTagAssignments,
  postVotes,
} from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import { activityMetadata, recordActivity } from "./activity";
import {
  checkValues,
  fieldsOf,
  fieldValuesInput,
  type FieldValue,
} from "./custom-fields";
import {
  demandOf,
  demandSchema,
  mrrOf,
  mrrSort,
  votedFromSegments,
} from "./demand";
import {
  afterCursor,
  filterConditions,
  filters,
  idList,
  restorable,
  RESTORE_MS,
  sorts,
  type Facet,
} from "./post-filters";
import { loadFactors, scoreOf, scoreSort, scoreSql } from "./scoring";
import { loadPost, postSchema, selectPosts, withTags } from "./post-view";
import { lockMergeTarget, recount } from "./thread-counts";
import {
  behalfSource,
  revenueDenied,
  seesRevenue,
  type BehalfSource,
} from "./schemas";
import { findVoter } from "./votes";
import {
  findBoard,
  findPost,
  loadProjects,
  notFound,
  relatedPosts,
} from "./visibility";

const postParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID, as a TypeID or a UUID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const postNotFound =
  "Post not found, deleted, or on a board the caller cannot see";
const page = {
  offset: pagingNumber(0, 1000000, 0).openapi({
    description:
      "Number of items to skip before the page starts. Pass the previous response's `nextOffset` to get the next page.",
    example: 0,
  }),
  limit: pagingNumber(1, 100, 50).openapi({
    description: "Maximum number of items to return in the page",
    example: 50,
  }),
};
const nonEmpty = (fields: object) =>
  Object.values(fields).some((value) => value !== undefined);
async function findStatus(db: Database, id?: TypeId<"post_status">) {
  const [status] = await db
    .select({
      id: postStatuses.id,
      name: postStatuses.name,
      slug: postStatuses.slug,
      color: postStatuses.color,
    })
    .from(postStatuses)
    .where(
      and(
        id ? eq(postStatuses.id, id) : eq(postStatuses.isDefault, true),
        isNull(postStatuses.deletedAt),
      ),
    )
    .orderBy(asc(postStatuses.position))
    .limit(1);
  if (id && !status) throw notFound("Status");
  return status;
}

/** All tags exist, or nothing changes. Returns the IDs without duplicates. */
async function checkTags(db: Database, ids: TypeId<"post_tag">[]) {
  const unique = [...new Set(ids)];
  if (!unique.length) return unique;
  const found = await db
    .select({ id: postTags.id })
    .from(postTags)
    .where(and(inArray(postTags.id, unique), isNull(postTags.deletedAt)));
  if (found.length !== unique.length) throw notFound("Tag");
  return unique;
}

const teammateOf = (members: string[]) =>
  members.length ? inArray(principal.kaneoUserId, members) : sql`false`;

const loadWithMembers = async (input: {
  workspaceId: string;
  userId: string;
}) => ({
  projects: await loadProjects(input),
  members: await memberUserIds(input.workspaceId),
});

const filterQuery = filters.extend({
  sort: z
    .enum([
      "newest",
      "oldest",
      "votes",
      "rice",
      "mrr",
      "score",
      "trending",
      "stale",
    ])
    .default("newest")
    .openapi({
      description:
        "Order of the list. `newest`: newest first (default). `oldest`: oldest first. `votes`: most votes first. `rice`: the RICE score, posts without one last. `mrr`: the monthly revenue of the voters' companies; needs the `quills:view_revenue` permission. `score`: the team score from the scoring factors, posts without a value last. `trending`: the most votes in the last 7 days, then the most votes. `stale`: the least recently changed first.",
    }),
  cursor: flexibleToTypeIdSchema("post").optional().openapi({
    description:
      "ID of the last post of the previous page, from `nextCursor`. Omit for the first page. Use the same filters and sort for every page.",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  limit: pagingNumber(1, 100, 20).openapi({
    description: "Maximum number of posts to return in the page",
    example: 20,
  }),
  authorPrincipalId: flexibleToTypeIdSchema("principal").optional().openapi({
    description: "Only posts written by this principal",
    example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
  }),
  updatedSince: z.iso.datetime({ offset: true }).max(64).optional().openapi({
    description:
      "Only posts changed at or after this ISO 8601 time, for an integration that syncs changes",
    example: "2026-11-18T00:00:00Z",
  }),
  // #79: triage by customer value.
  minVotes: pagingNumber(0, 1000000).optional().openapi({
    description: "Only posts with at least this many votes",
    example: 10,
  }),
  minMrrCents: pagingNumber(0, 2147483647).optional().openapi({
    description:
      "Only posts whose voters' companies pay at least this monthly revenue, in cents. Needs the `quills:view_revenue` permission.",
    example: 500000,
  }),
  segmentIds: idList("segment").openapi({
    description:
      "Only posts with a counted voter in at least one of these segments: comma-separated segment IDs, at most 50",
    example: "segment_01jd3kj9t1w3y5a7c9e1g3j5m7",
  }),
  minScore: z
    .string()
    .regex(/^-?\d{1,4}$/, "Expected an integer")
    .transform(Number)
    .optional()
    .openapi({
      type: "integer",
      description:
        "Only posts with at least this team score, an integer from -9999 to 9999",
      example: 5,
    }),
});

const listPosts = defineQuillsRoute({
  method: "get",
  path: "/posts",
  operationId: "listQuillsPosts",
  summary: "List the visible feedback posts",
  description:
    "Lists feedback posts with cursor paging, newest first by default. Leaves out merged posts, test-customer posts and posts on boards hidden by their project links (a board linked to projects needs access to one of them). showDeleted=true lists posts deleted in the last 30 days instead. Each post has its demand, as getQuillsPostDemand counts it, without segments, and its team score. authorPrincipalId keeps only the posts that one person wrote. minVotes, minMrrCents, segmentIds (a counted voter in one of the segments) and minScore filter by customer value. Requires the `quills:read` permission. Without `quills:view_revenue`, demand.mrrCents is null, and sort=mrr or minMrrCents is 403.",
  action: "read",
  callerActions: true,
  query: filterQuery,
  response: z.object({
    items: z
      .array(
        postSchema.extend({
          demand: demandSchema.openapi({
            description:
              "The post's demand, as getQuillsPostDemand counts it, without segments",
          }),
          teamScore: z.number().nullable().openapi({
            description:
              "The sum of weight × value over the team's scoring factors; null without a value.",
            example: 6.5,
          }),
        }),
      )
      .openapi({ description: "Posts of this page, in the requested order" }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Value to pass as `cursor` for the next page; null when this is the last page",
      example: "post_01jd3kk2w4y6a8c0e2g4j6m8p0",
    }),
    hasMore: z.boolean().openapi({
      description: "Whether more posts follow this page",
    }),
  }),
  responseDescription: "One page of posts",
  errors: {
    404: "The `cursor` post was not found or is on a board the caller cannot see",
    409: "Not returned by this operation",
  },
  load: loadProjects,
  handler: async ({ db, query, loaded: projects, actions }) => {
    const revenue = seesRevenue(actions);
    // An order or a filter by revenue would show it.
    if (!revenue && (query.sort === "mrr" || query.minMrrCents !== undefined))
      throw revenueDenied();
    // A cursor is a post the caller can see; a hidden or missing one is 404, not a probe.
    if (query.cursor) await findPost(db, query.cursor, projects, true);
    const factors = await loadFactors(db);
    const sort =
      query.sort === "mrr"
        ? mrrSort(db, projects)
        : query.sort === "score"
          ? scoreSort(factors)
          : sorts[query.sort];
    const rows = await selectPosts(
      db,
      and(
        filterConditions(db, query, projects),
        query.authorPrincipalId &&
          eq(posts.principalId, query.authorPrincipalId),
        query.updatedSince
          ? gte(posts.updatedAt, new Date(query.updatedSince))
          : undefined,
        query.minVotes === undefined
          ? undefined
          : sql`${posts.voteCount} >= ${query.minVotes}`,
        query.minMrrCents === undefined
          ? undefined
          : sql`${mrrOf(db, sql`${posts}.id`, projects)} >= ${query.minMrrCents}`,
        query.segmentIds?.length
          ? votedFromSegments(db, query.segmentIds, projects)
          : undefined,
        query.minScore === undefined
          ? undefined
          : sql`${scoreSql(sql`${posts}`, factors)} >= ${query.minScore}`,
        query.cursor && afterCursor(query.cursor, sort),
      ),
    )
      .orderBy(...sort.order)
      .limit(query.limit + 1);
    const hasMore = rows.length > query.limit;
    const page = await withTags(db, rows.slice(0, query.limit));
    const demand = await demandOf(
      db,
      page.map((post) => post.id),
      projects,
      revenue,
    );
    const items = page.map((post) => ({
      ...post,
      demand: demand(post.id),
      teamScore: scoreOf(factors, post.factorValues),
    }));
    return { items, nextCursor: hasMore ? items.at(-1)!.id : null, hasMore };
  },
});

const facet = (what: string, example: string) =>
  z
    .array(
      z.object({
        id: z.string().openapi({ description: `${what} ID`, example }),
        count: z.number().openapi({
          description: `Number of matching posts with this ${what.toLowerCase()}`,
          example: 12,
        }),
      }),
    )
    .openapi({
      description: `Matching post counts per ${what.toLowerCase()}, ignoring the ${what.toLowerCase()} filter itself. Values without posts are left out.`,
    });
const getCounts = defineQuillsRoute({
  method: "get",
  path: "/posts/counts",
  operationId: "getQuillsPostFilterCounts",
  summary: "Count the visible posts per filter value",
  description:
    "Counts the posts that listQuillsPosts would return, per status, board and tag, for building filter menus. Uses the list filters and visibility rules. Each facet leaves out its own filter, so it shows what choosing another value would return. `deleted` counts the posts deleted in the last 30 days. Requires the `quills:read` permission.",
  action: "read",
  query: filters,
  response: z.object({
    statuses: facet("Status", "post_status_01jd3kb2c4e6g8j0m2p4r6t8v0"),
    boards: facet("Board", "board_01jd3k9p4s6v8x0z2b4d6f8h0j"),
    tags: facet("Tag", "post_tag_01jd3kg4p6r8t0w2y4a6c8e0g2"),
    deleted: z.number().openapi({
      description:
        "Number of matching posts deleted in the last 30 days, which can still be restored",
      example: 2,
    }),
  }),
  responseDescription: "Post counts",
  errors: {
    404: "Not returned by this operation",
    409: "Not returned by this operation",
  },
  load: loadProjects,
  handler: async ({ db, query, loaded: projects }) => {
    const from = <K extends typeof posts.statusId | typeof posts.boardId>(
      key: K,
      omit: Facet,
    ) =>
      db
        .select({ id: key, count: count() })
        .from(posts)
        .innerJoin(boards, eq(boards.id, posts.boardId))
        .where(and(filterConditions(db, query, projects, omit), isNotNull(key)))
        .groupBy(key);
    // One transaction client: the queries run one after another.
    const statuses = await from(posts.statusId, "status");
    const boardCounts = await from(posts.boardId, "board");
    const tags = await db
      .select({ id: postTagAssignments.tagId, count: count() })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .innerJoin(postTagAssignments, eq(postTagAssignments.postId, posts.id))
      .innerJoin(postTags, eq(postTags.id, postTagAssignments.tagId))
      .where(
        and(
          filterConditions(db, query, projects, "tags"),
          isNull(postTags.deletedAt),
        ),
      )
      .groupBy(postTagAssignments.tagId);
    const [deleted] = await db
      .select({ count: count() })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(
        and(filterConditions(db, query, projects, "deleted"), restorable()),
      );
    return {
      statuses: statuses.map((row) => ({ id: row.id!, count: row.count })),
      boards: boardCounts,
      tags,
      deleted: deleted?.count ?? 0,
    };
  },
});

const ownerCandidates = defineQuillsRoute({
  method: "get",
  path: "/posts/owner-candidates",
  operationId: "listQuillsPostOwnerCandidates",
  summary: "List the teammates who can own a post",
  description:
    "Lists the current workspace members who can be set as a post's owner, sorted by display name, with offset paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object(page),
  response: z.object({
    items: z
      .array(
        z.object({
          principalId: z.string().openapi({
            description:
              "Principal ID of the teammate; pass it as `ownerPrincipalId` to setQuillsPostOwner",
            example: "principal_01jd3kd8j0m2p4r6t8w0y2a4c6",
          }),
          name: z.string().nullable().openapi({
            description: "Display name; null when the teammate has none",
            example: "Sam Rivera",
          }),
          avatarUrl: z.string().nullable().openapi({
            description: "Avatar image URL; null when the teammate has none",
            example: "https://example.com/avatars/sam.png",
          }),
        }),
      )
      .openapi({ description: "Teammates of this page" }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page; null when this is the last page",
      example: 50,
    }),
  }),
  responseDescription: "Teammates",
  errors: {
    404: "Not returned by this operation",
    409: "Not returned by this operation",
  },
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({ db, query, loaded: members }) => {
    const rows = await db
      .select({
        principalId: principal.id,
        name: principal.displayName,
        avatarUrl: principal.avatarUrl,
      })
      .from(principal)
      .where(teammateOf(members))
      .orderBy(asc(principal.displayName), asc(principal.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    return {
      items: rows.slice(0, query.limit),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

const getPost = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}",
  operationId: "getQuillsPost",
  summary: "Get a feedback post",
  description:
    "Returns one post with its tags, custom fields and scores, whether the caller voted, the widget context it was sent with and its image attachments. A deleted post or a post on a board the caller cannot see is 404. Requires the `quills:read` permission.",
  action: "read",
  allowItemScoped: "read",
  params: postParams,
  response: postSchema.extend({
    hasVoted: z.boolean().openapi({
      description:
        "Whether the caller has voted on the post, or on the post it was merged into or another post merged into that one",
    }),
    /** The caller's principal, to remove the caller's vote and to find the caller's comments. */
    viewerPrincipalId: z.string().openapi({
      description:
        "The caller's principal ID, for removing the caller's vote or finding the caller's comments",
      example: "principal_01jd3kd8j0m2p4r6t8w0y2a4c6",
    }),
    /** Host-page context that the widget sent with the post, such as pageUrl and browser. */
    widgetMetadata: z
      .record(z.string(), z.string())
      .nullable()
      .openapi({
        description:
          "Host-page context that the widget sent with the post, as string key-value pairs; null when the post did not come from the widget with context",
        example: {
          pageUrl: "https://example.com/pricing",
          browser: "Firefox 133",
        },
      }),
    /** Images the author attached; GET /files/{fileId} gives a download URL. */
    attachments: z.array(attachment).openapi({
      description:
        "Images the author attached; GET /files/{fileId} gives a download URL",
    }),
  }),
  responseDescription: "Post",
  errors: { 404: postNotFound, 409: "Not returned by this operation" },
  load: loadProjects,
  handler: async ({
    db,
    actor,
    params,
    loaded: projects,
    isLimitedCollaborator,
  }) => {
    if (isLimitedCollaborator) {
      await assertQuillsItemShare(db, actor.userId, "post", params.postId);
    }
    const post = await findPost(
      db,
      params.postId,
      projects,
      false,
      Boolean(isLimitedCollaborator),
    );
    // Votes count on the post a merged post points to, as the vote routes store them.
    const voted = await db
      .select({ id: postVotes.id })
      .from(postVotes)
      .where(
        and(
          inArray(
            postVotes.postId,
            relatedPosts(db, post.canonicalPostId ?? post.id),
          ),
          eq(postVotes.principalId, actor.principalId),
        ),
      )
      .limit(1);
    const [context] = await db
      .select({ widgetMetadata: posts.widgetMetadata })
      .from(posts)
      .where(eq(posts.id, post.id));
    return {
      ...(await loadPost(db, params.postId)),
      hasVoted: voted.length > 0,
      viewerPrincipalId: actor.principalId,
      attachments: (await readAttachments(db, { postIds: [post.id] })).map(
        attachmentFields,
      ),
      // An imported row may hold other JSON: only string values are returned.
      widgetMetadata: context?.widgetMetadata
        ? Object.fromEntries(
            Object.entries(context.widgetMetadata).filter(
              (entry): entry is [string, string] =>
                typeof entry[1] === "string",
            ),
          )
        : null,
    };
  },
});

/**
 * Creates a post on a visible board, with its author's vote and subscription. The author is the
 * actor, or `author` (for example a customer); then the actor is recorded as the teammate who tracks
 * it and who added the author's vote, and the post history records the author and `source` (#73).
 * The author is subscribed as the portal subscribes its own authors.
 */
export async function insertPost(
  db: Database,
  actor: QuillsActor,
  projects: string[],
  input: {
    boardId: TypeId<"board">;
    title: string;
    content: string;
    statusId?: TypeId<"post_status">;
    tagIds: TypeId<"post_tag">[];
    author?: TypeId<"principal">;
    source?: BehalfSource;
    /** Values of the board's fields, internal ones included. */
    customFields?: Record<string, FieldValue | null>;
  },
) {
  const board = await findBoard(db, input.boardId, projects);
  const [row] = await db
    .select({ settings: boards.settings })
    .from(boards)
    .where(eq(boards.id, board.id));
  const customFieldValues = checkValues(
    fieldsOf(row?.settings),
    input.customFields,
    { team: true },
  );
  const status = await findStatus(db, input.statusId);
  const tagIds = await checkTags(db, input.tagIds);
  const author = input.author ?? actor.principalId;
  const behalf = author !== actor.principalId;
  const source = input.source ?? "other";
  const [post] = await db
    .insert(posts)
    .values({
      boardId: board.id,
      title: input.title,
      content: input.content,
      statusId: status?.id ?? null,
      principalId: author,
      ...(behalf && { trackedByPrincipalId: actor.principalId }),
      voteCount: 1,
      customFieldValues,
    })
    .returning({ id: posts.id });
  const postId = post!.id;
  await db.insert(postVotes).values({
    postId,
    principalId: author,
    ...(behalf && {
      sourceType: source,
      addedByPrincipalId: actor.principalId,
    }),
  });
  if (tagIds.length)
    await db
      .insert(postTagAssignments)
      .values(tagIds.map((tagId) => ({ postId, tagId })));
  await db
    .insert(postSubscriptions)
    .values({ postId, principalId: author, reason: "author" });
  const [person] = behalf
    ? await db
        .select({ name: principal.displayName })
        .from(principal)
        .where(eq(principal.id, author))
    : [];
  await recordActivity(db, actor, postId, {
    type: "post.created",
    metadata: {
      boardName: board.name,
      ...(behalf && {
        authorPrincipalId: author,
        authorName: person?.name ?? null,
        source,
      }),
    },
  });
  return postId;
}

const createPost = defineQuillsRoute({
  method: "post",
  path: "/posts",
  operationId: "createQuillsPost",
  summary: "Create a feedback post",
  description:
    "Creates a published post on a board the caller can see. The author is the caller, or `authorPrincipalId` to post on behalf of a person of this workspace (that also needs the `quills:update` permission). The author is the first voter and is subscribed to the post. On behalf of a person, the post history and the audit log record you, the person and `source`. Without a status, the post gets the default status. customFields must hold a value for each required field of the board, internal fields included; 400 for a missing or wrongly typed value. Requires the `quills:create` permission. Records a `post.created` event and a `post.created` activity entry.",
  action: "create",
  callerActions: true,
  body: z.object({
    boardId: flexibleToTypeIdSchema("board").openapi({
      description: "ID of the board to post on",
      example: "board_01jd3k9p4s6v8x0z2b4d6f8h0j",
    }),
    title: z.string().trim().min(1).max(200).openapi({
      description: "Post title, 1 to 200 characters after trimming",
      example: "Export reports to CSV",
    }),
    content: z.string().trim().max(10000).default("").openapi({
      description: "Post body text, up to 10,000 characters. Default empty.",
      example: "We need to share weekly numbers with finance in a spreadsheet.",
    }),
    statusId: flexibleToTypeIdSchema("post_status").optional().openapi({
      description:
        "ID of the post's status. Absent: the workspace's default status, if one is set.",
      example: "post_status_01jd3kb2c4e6g8j0m2p4r6t8v0",
    }),
    tagIds: z
      .array(flexibleToTypeIdSchema("post_tag"))
      .max(50)
      .default([])
      .openapi({
        description:
          "IDs of active tags to add, at most 50; duplicates are ignored. Default none.",
        example: ["post_tag_01jd3kg4p6r8t0w2y4a6c8e0g2"],
      }),
    authorPrincipalId: flexibleToTypeIdSchema("principal").optional().openapi({
      description:
        "Principal ID of the person to post on behalf of, such as a customer; not a service principal. Absent or the caller's own ID: the caller is the author.",
      example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
    }),
    source: behalfSource,
    customFields: fieldValuesInput.optional(),
  }),
  response: postSchema,
  responseDescription: "Created post",
  errors: {
    400: "A custom field value is missing, unknown or of the wrong type",
    404: "Board, status, tag or author not found, or the board is one the caller cannot see",
    409: "Not returned by this operation",
  },
  event: ({ body }, result, raw) => ({
    type: "post.created",
    entityType: "post",
    entityId: result.id,
    payload: {
      boardId: result.boardId,
      // The audit row of an on-behalf post names the person and the source (#73).
      ...((raw as { behalf: boolean }).behalf && {
        onBehalfOf: result.principalId,
        source: body.source,
      }),
    },
  }),
  load: loadProjects,
  handler: async ({ db, actor, body, loaded: projects, actions }) => {
    const { authorPrincipalId, source, ...input } = body;
    const behalf =
      authorPrincipalId !== undefined &&
      authorPrincipalId !== actor.principalId;
    if (behalf && !actions.has("update"))
      throw new HTTPException(403, {
        message: "Posting on behalf of a person needs the update action",
      });
    const author = behalf
      ? (await findVoter(db, authorPrincipalId)).id
      : undefined;
    const postId = await insertPost(db, actor, projects, {
      ...input,
      author,
      source,
    });
    return { ...(await loadPost(db, postId)), behalf };
  },
});

/** The post's field values with an update merged on, checked against its board's fields. */
async function updatedValues(
  db: Database,
  postId: TypeId<"post">,
  input: Record<string, FieldValue | null>,
) {
  // The row lock keeps a parallel update of other fields from being lost.
  const [row] = await db
    .select({ boardId: posts.boardId, current: posts.customFieldValues })
    .from(posts)
    .where(eq(posts.id, postId))
    .for("update");
  const [board] = await db
    .select({ settings: boards.settings })
    .from(boards)
    .where(eq(boards.id, row!.boardId));
  return checkValues(fieldsOf(board?.settings), input, {
    team: true,
    current: row!.current,
  });
}

const updatePost = defineQuillsRoute({
  method: "patch",
  path: "/posts/{postId}",
  operationId: "updateQuillsPost",
  summary: "Edit a post's title, content, ETA, comment lock or custom fields",
  description:
    "Changes the given fields of a post; at least one is required, and absent fields stay as they are. A title or content change keeps the previous version in the edit history. An ETA is stored as the first day of its UTC month. customFields changes the given fields only; null clears one, and a required field cannot be cleared. Requires the `quills:update` permission and access to the post's board. Records a `post.updated` event that names the changed fields, and a `comments.locked` or `comments.unlocked` activity entry when the lock changes.",
  action: "update",
  params: postParams,
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional().openapi({
        description: "New title, 1 to 200 characters after trimming",
        example: "Export reports to CSV and Excel",
      }),
      content: z.string().trim().max(10000).optional().openapi({
        description:
          "New body text, up to 10,000 characters. Replaces any rich-text version of the body.",
        example: "Finance needs weekly numbers in a spreadsheet.",
      }),
      eta: z.iso
        .datetime({ offset: true })
        .max(64)
        .refine((value) => !value.startsWith("0000"), "Year 0 is not a date")
        .nullable()
        .optional()
        .openapi({
          description:
            "Target ship date as an ISO 8601 date-time; stored as 00:00 UTC on the first day of its UTC month. Null clears it.",
          example: "2027-03-15T00:00:00Z",
        }),
      isCommentsLocked: z.boolean().optional().openapi({
        description:
          "Whether to lock the thread: customers cannot comment, teammates still can",
      }),
      customFields: fieldValuesInput.optional(),
    })
    .refine(nonEmpty, { message: "Provide at least one field" }),
  response: postSchema,
  responseDescription: "Updated post",
  errors: {
    400: "No field given, or a custom field value is unknown, of the wrong type, or clears a required field",
    404: postNotFound,
    409: "Not returned by this operation",
  },
  event: ({ params, body }) => ({
    type: "post.updated",
    entityType: "post",
    entityId: params.postId,
    payload: {
      fields: Object.entries(body)
        .filter(([, value]) => value !== undefined)
        .map(([key]) => key)
        .join(","),
    },
  }),
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects);
    const customFieldValues =
      body.customFields &&
      (await updatedValues(db, post.id, body.customFields));
    if (
      (body.title !== undefined && body.title !== post.title) ||
      (body.content !== undefined && body.content !== post.content)
    )
      await db.insert(postEditHistory).values({
        postId: post.id,
        editorPrincipalId: actor.principalId,
        previousTitle: post.title,
        previousContent: post.content,
        previousContentJson: post.contentJson,
      });
    // The first day of the ETA's UTC month; setUTC* keeps years below 100.
    const eta = typeof body.eta === "string" ? new Date(body.eta) : body.eta;
    eta?.setUTCDate(1);
    eta?.setUTCHours(0, 0, 0, 0);
    await db
      .update(posts)
      .set({
        title: body.title,
        // Rich content from the source no longer matches edited text.
        ...(body.content !== undefined && {
          content: body.content,
          contentJson: null,
        }),
        eta,
        isCommentsLocked: body.isCommentsLocked,
        ...(customFieldValues !== undefined && { customFieldValues }),
        updatedAt: new Date(),
      })
      .where(eq(posts.id, post.id));
    if (
      body.isCommentsLocked !== undefined &&
      body.isCommentsLocked !== post.isCommentsLocked
    )
      await recordActivity(db, actor, post.id, {
        type: body.isCommentsLocked ? "comments.locked" : "comments.unlocked",
      });
    return loadPost(db, post.id);
  },
});

const setStatus = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/status",
  operationId: "setQuillsPostStatus",
  summary: "Set a post's status",
  description:
    "Moves a post to another status. When the status changes, records a `status.changed` activity entry. Records a `post.status_changed` event, which notifies the post's subscribers who follow status changes (in the app and by email, per their preferences) and can run the board's task rule. Setting the current status again changes nothing but still records the event. Requires the `quills:update` permission and access to the post's board.",
  action: "update",
  params: postParams,
  body: z.object({
    statusId: flexibleToTypeIdSchema("post_status").openapi({
      description: "ID of the new status; must not be deleted",
      example: "post_status_01jd3kb2c4e6g8j0m2p4r6t8v0",
    }),
  }),
  response: postSchema,
  responseDescription: "Updated post",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see, or status not found",
    409: "Not returned by this operation",
  },
  // The previous status lets the board task rule tell a move back (RFC 0005, decision 3), and
  // keyTasks the task actions that a scoped API key allows the rule (create, update).
  event: ({ params, body, apiKeyScope }, _result, raw) => {
    const previous = (raw as { previousStatusId?: string | null })
      .previousStatusId;
    const keyTasks = apiKeyScope
      ? (apiKeyScope.task ?? [])
          .filter((action) => action === "create" || action === "update")
          .join(",")
      : undefined;
    return {
      type: "post.status_changed",
      entityType: "post",
      entityId: params.postId,
      payload: {
        statusId: body.statusId,
        ...(previous && { previousStatusId: previous }),
        ...(keyTasks !== undefined && { keyTasks }),
      },
    };
  },
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects);
    const next = (await findStatus(db, body.statusId))!;
    if (post.statusId !== next.id) {
      const [previous] = post.statusId
        ? await db
            .select({ name: postStatuses.name, color: postStatuses.color })
            .from(postStatuses)
            .where(eq(postStatuses.id, post.statusId))
        : [];
      await db
        .update(posts)
        .set({ statusId: next.id, updatedAt: new Date() })
        .where(eq(posts.id, post.id));
      await recordActivity(db, actor, post.id, {
        type: "status.changed",
        metadata: {
          fromName: previous?.name ?? null,
          fromColor: previous?.color ?? null,
          toName: next.name,
          toSlug: next.slug,
          toColor: next.color,
        },
      });
    }
    // The response schema leaves the extra key out; the event above reads it.
    return Object.assign(await loadPost(db, post.id), {
      previousStatusId: post.statusId,
    });
  },
});

const setBoard = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/board",
  operationId: "setQuillsPostBoard",
  summary: "Move a post to another board",
  description:
    "Moves a post to another board. The caller must see both boards. The post keeps its votes, comments, status and custom field values. When the board changes, records a `post.board_changed` activity entry. Records a `post.moved` event. Requires the `quills:update` permission.",
  action: "update",
  params: postParams,
  body: z.object({
    boardId: flexibleToTypeIdSchema("board").openapi({
      description: "ID of the board to move the post to",
      example: "board_01jd3kh7r9t1w3y5a7c9e1g3j5",
    }),
  }),
  response: postSchema,
  responseDescription: "Moved post",
  errors: {
    404: "Post or target board not found, deleted, or on a board the caller cannot see",
    409: "Not returned by this operation",
  },
  event: ({ params, body }) => ({
    type: "post.moved",
    entityType: "post",
    entityId: params.postId,
    payload: { boardId: body.boardId },
  }),
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects);
    const target = await findBoard(db, body.boardId, projects);
    if (post.boardId !== target.id) {
      await db
        .update(posts)
        .set({ boardId: target.id, updatedAt: new Date() })
        .where(eq(posts.id, post.id));
      await recordActivity(db, actor, post.id, {
        type: "post.board_changed",
        metadata: {
          fromBoardId: post.boardId,
          fromBoardName: post.boardName,
          toBoardId: target.id,
          toBoardName: target.name,
        },
      });
    }
    return loadPost(db, post.id);
  },
});

const setOwner = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/owner",
  operationId: "setQuillsPostOwner",
  summary: "Assign or clear a post's owner",
  description:
    "Sets the teammate who owns a post, or clears the owner with null. The owner must be a current workspace member (see listQuillsPostOwnerCandidates). When the owner changes, records an `owner.assigned` or `owner.unassigned` activity entry. Records a `post.owner_changed` event. Requires the `quills:update` permission and access to the post's board.",
  action: "update",
  params: postParams,
  body: z.object({
    ownerPrincipalId: flexibleToTypeIdSchema("principal").nullable().openapi({
      description:
        "Principal ID of the teammate to own the post; null clears the owner",
      example: "principal_01jd3kd8j0m2p4r6t8w0y2a4c6",
    }),
  }),
  response: postSchema,
  responseDescription: "Updated post",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see, or the owner is not a current workspace member",
    409: "Not returned by this operation",
  },
  event: ({ params, body }) => ({
    type: "post.owner_changed",
    entityType: "post",
    entityId: params.postId,
    payload: body.ownerPrincipalId
      ? { ownerPrincipalId: body.ownerPrincipalId }
      : undefined,
  }),
  load: loadWithMembers,
  handler: async ({ db, actor, params, body, loaded }) => {
    const post = await findPost(db, params.postId, loaded.projects);
    const [owner] = body.ownerPrincipalId
      ? await db
          .select({ name: principal.displayName })
          .from(principal)
          .where(
            and(
              eq(principal.id, body.ownerPrincipalId),
              teammateOf(loaded.members),
            ),
          )
      : [];
    if (body.ownerPrincipalId && !owner) throw notFound("Teammate");
    if (post.ownerPrincipalId !== body.ownerPrincipalId) {
      const [previous] = post.ownerPrincipalId
        ? await db
            .select({ name: principal.displayName })
            .from(principal)
            .where(eq(principal.id, post.ownerPrincipalId))
        : [];
      await db
        .update(posts)
        .set({ ownerPrincipalId: body.ownerPrincipalId, updatedAt: new Date() })
        .where(eq(posts.id, post.id));
      await recordActivity(
        db,
        actor,
        post.id,
        owner
          ? {
              type: "owner.assigned",
              metadata: {
                ownerName: owner.name,
                ...(previous && { previousOwnerName: previous.name }),
              },
            }
          : {
              type: "owner.unassigned",
              metadata: { previousOwnerName: previous?.name ?? null },
            },
      );
    }
    return loadPost(db, post.id);
  },
});

async function applyTagDiff(
  db: Database,
  actor: QuillsActor,
  postId: TypeId<"post">,
  toAdd: TypeId<"post_tag">[],
  toRemove: TypeId<"post_tag">[],
) {
  // The activity names only rows this request changed, so a parallel write neither fails nor repeats it.
  const removed = toRemove.length
    ? (
        await db
          .delete(postTagAssignments)
          .where(
            and(
              eq(postTagAssignments.postId, postId),
              inArray(postTagAssignments.tagId, toRemove),
            ),
          )
          .returning({ tagId: postTagAssignments.tagId })
      ).map((row) => row.tagId)
    : [];
  const added = toAdd.length
    ? (
        await db
          .insert(postTagAssignments)
          .values(toAdd.map((tagId) => ({ postId, tagId })))
          .onConflictDoNothing()
          .returning({ tagId: postTagAssignments.tagId })
      ).map((row) => row.tagId)
    : [];
  const names =
    added.length + removed.length
      ? await db
          .select({ id: postTags.id, name: postTags.name })
          .from(postTags)
          .where(inArray(postTags.id, [...added, ...removed]))
      : [];
  const tagNames = (ids: string[]) =>
    ids.map((id) => names.find((tag) => tag.id === id)?.name ?? "Unknown");
  if (added.length)
    await recordActivity(db, actor, postId, {
      type: "tags.added",
      metadata: { tagNames: tagNames(added) },
    });
  if (removed.length)
    await recordActivity(db, actor, postId, {
      type: "tags.removed",
      metadata: { tagNames: tagNames(removed) },
    });
}

const setTags = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/tags",
  operationId: "setQuillsPostTags",
  summary: "Replace a post's tags",
  description:
    "Replaces the post's tags with the given set; an empty list removes all tags. All or nothing: one missing, deleted or foreign tag returns 404 and leaves the tags unchanged. Records `tags.added` and `tags.removed` activity entries for the tags this request changed, and a `post.tags_changed` event. Requires the `quills:update` permission and access to the post's board.",
  action: "update",
  params: postParams,
  body: z.object({
    tagIds: z
      .array(flexibleToTypeIdSchema("post_tag"))
      .max(50)
      .openapi({
        description:
          "IDs of the active tags the post should have, at most 50; duplicates are ignored",
        example: [
          "post_tag_01jd3kg4p6r8t0w2y4a6c8e0g2",
          "post_tag_01jd3km5y7a9c1e3g5j7m9p1r3",
        ],
      }),
  }),
  response: postSchema,
  responseDescription: "Updated post",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see, or a tag not found or deleted",
    409: "Not returned by this operation",
  },
  event: ({ params }) => ({
    type: "post.tags_changed",
    entityType: "post",
    entityId: params.postId,
  }),
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects);
    const next = await checkTags(db, body.tagIds);
    const current = (
      await db
        .select({ tagId: postTagAssignments.tagId })
        .from(postTagAssignments)
        .where(eq(postTagAssignments.postId, post.id))
    ).map((row) => row.tagId);
    const toAdd = next.filter((id) => !current.includes(id));
    const toRemove = current.filter((id) => !next.includes(id));
    await applyTagDiff(db, actor, post.id, toAdd, toRemove);
    return loadPost(db, post.id);
  },
});

const patchTags = defineQuillsRoute({
  method: "patch",
  path: "/posts/{postId}/tags",
  operationId: "patchQuillsPostTags",
  summary: "Atomically add or remove tags on a post",
  description:
    "Adds `addTagIds` and removes `removeTagIds` without replacing unrelated tags or touching soft-deleted tag history. Rejects unknown/foreign tags with 404.",
  action: "update",
  params: postParams,
  body: z
    .object({
      addTagIds: z
        .array(flexibleToTypeIdSchema("post_tag"))
        .min(1)
        .max(50)
        .optional(),
      removeTagIds: z
        .array(flexibleToTypeIdSchema("post_tag"))
        .min(1)
        .max(50)
        .optional(),
    })
    .refine(
      (b) =>
        (b.addTagIds?.length ?? 0) > 0 || (b.removeTagIds?.length ?? 0) > 0,
      "Provide addTagIds or removeTagIds",
    )
    .refine((b) => {
      if (!b.addTagIds?.length || !b.removeTagIds?.length) return true;
      const removeSet = new Set(b.removeTagIds);
      return !b.addTagIds.some((id) => removeSet.has(id));
    }, "addTagIds and removeTagIds cannot overlap"),
  response: postSchema,
  responseDescription: "Updated post",
  errors: {
    404: `${postNotFound}, or a tag was not found`,
    409: "Not returned by this operation",
  },
  event: ({ params }) => ({
    type: "post.tags_changed",
    entityType: "post",
    entityId: params.postId,
  }),
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects);
    const toAdd = body.addTagIds?.length
      ? await checkTags(db, body.addTagIds)
      : [];
    const toRemove = body.removeTagIds?.length
      ? await checkTags(db, body.removeTagIds)
      : [];
    await applyTagDiff(db, actor, post.id, toAdd, toRemove);
    return loadPost(db, post.id);
  },
});

const deletePost = defineQuillsRoute({
  method: "delete",
  path: "/posts/{postId}",
  operationId: "deleteQuillsPost",
  summary: "Delete a feedback post",
  description:
    "Soft-deletes a post. A teammate with the `quills:delete` permission can restore it for 30 days. When the post was merged into another post, recounts that post's votes and comments. Records a `post.deleted` event and activity entry. Deleting an already deleted post returns 404. Requires the `quills:delete` permission and access to the post's board.",
  action: "delete",
  params: postParams,
  response: postSchema,
  responseDescription: "Deleted post",
  errors: {
    404: "Post not found, already deleted, or on a board the caller cannot see",
    409: "Not returned by this operation",
  },
  event: ({ params }) => ({
    type: "post.deleted",
    entityType: "post",
    entityId: params.postId,
  }),
  load: loadProjects,
  handler: async ({ db, actor, params, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects);
    const target = await lockMergeTarget(db, post.id);
    // The state in WHERE makes the second of two parallel deletes a 404, not a repeat.
    const [row] = await db
      .update(posts)
      .set({ deletedAt: new Date(), deletedByPrincipalId: actor.principalId })
      .where(and(eq(posts.id, post.id), isNull(posts.deletedAt)))
      .returning({ id: posts.id });
    if (!row) throw notFound("Post");
    if (target) await recount(db, target);
    await recordActivity(db, actor, post.id, { type: "post.deleted" });
    return loadPost(db, post.id);
  },
});

const restorePost = defineQuillsRoute({
  method: "post",
  path: "/posts/{postId}/restore",
  operationId: "restoreQuillsPost",
  summary: "Restore a deleted feedback post",
  description:
    "Restores a soft-deleted post, only within 30 days of the deletion. When the post was merged into another post, recounts that post's votes and comments. Records a `post.restored` event and activity entry. Requires the `quills:delete` permission and access to the post's board.",
  action: "delete",
  params: postParams,
  response: postSchema,
  responseDescription: "Restored post",
  errors: {
    404: "Post not found or on a board the caller cannot see",
    409: "The post is not deleted, or was deleted more than 30 days ago",
  },
  event: ({ params }) => ({
    type: "post.restored",
    entityType: "post",
    entityId: params.postId,
  }),
  load: loadProjects,
  handler: async ({ db, actor, params, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects, true);
    if (post.deletedAt && post.deletedAt.getTime() < Date.now() - RESTORE_MS)
      throw new HTTPException(409, {
        message: "Posts can be restored within 30 days of deletion",
      });
    const target = await lockMergeTarget(db, post.id);
    const [row] = await db
      .update(posts)
      .set({ deletedAt: null, deletedByPrincipalId: null })
      .where(and(eq(posts.id, post.id), isNotNull(posts.deletedAt)))
      .returning({ id: posts.id });
    if (!row) throw new HTTPException(409, { message: "Post is not deleted" });
    if (target) await recount(db, target);
    await recordActivity(db, actor, post.id, { type: "post.restored" });
    return loadPost(db, post.id);
  },
});

const listActivity = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/activity",
  operationId: "listQuillsPostActivity",
  summary: "List a post's activity, newest first",
  description:
    "Lists the post's history (creation, status, board, owner and tag changes, votes added for people, comment moderation, hiding, deletion and task creation), newest first, with offset paging. Requires the `quills:read` permission and access to the post's board.",
  action: "read",
  params: postParams,
  query: z.object(page),
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Activity entry ID",
            example: "post_activity_01jd3kn8a0c2e4g6j8m0p2r4t6",
          }),
          type: z.string().openapi({
            description:
              "Activity type, such as `post.created`, `status.changed`, `post.board_changed`, `owner.assigned`, `owner.unassigned`, `tags.added`, `tags.removed`, `vote.proxy`, `vote.removed`, `comments.locked`, `comment.pinned`, `post.hidden`, `post.deleted`, `post.restored`, `task.created` or `task.create_failed`",
            example: "status.changed",
          }),
          principalId: z.string().nullable().openapi({
            description:
              "Principal ID of the person who did it; null when not recorded",
            example: "principal_01jd3kd8j0m2p4r6t8w0y2a4c6",
          }),
          actorName: z.string().nullable().openapi({
            description:
              "Display name of the person who did it; null when unknown or without a name",
            example: "Sam Rivera",
          }),
          metadata: activityMetadata,
          createdAt: responseTimestamp.openapi({
            description: "When it happened",
            example: "2026-11-20T09:15:42.000Z",
          }),
        }),
      )
      .openapi({ description: "Activity entries of this page" }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page; null when this is the last page",
      example: 50,
    }),
  }),
  responseDescription: "Activity",
  errors: { 404: postNotFound, 409: "Not returned by this operation" },
  load: loadProjects,
  handler: async ({ db, params, query, loaded: projects }) => {
    await findPost(db, params.postId, projects);
    const rows = await db
      .select({
        id: postActivity.id,
        type: postActivity.type,
        principalId: postActivity.principalId,
        actorName: principal.displayName,
        metadata: postActivity.metadata,
        createdAt: postActivity.createdAt,
      })
      .from(postActivity)
      .leftJoin(principal, eq(principal.id, postActivity.principalId))
      .where(eq(postActivity.postId, params.postId))
      .orderBy(desc(postActivity.createdAt), desc(postActivity.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    return {
      items: rows
        .slice(0, query.limit)
        // An imported row whose metadata does not fit reads as {}; it does not fail the page.
        .map((row) => ({
          ...row,
          metadata: activityMetadata.safeParse(row.metadata).data ?? {},
        })),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

// Static paths come before /posts/{postId}, so "counts" is never read as a post ID.
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listPosts)
  .openapi(...getCounts)
  .openapi(...ownerCandidates)
  .openapi(...getPost)
  .openapi(...createPost)
  .openapi(...updatePost)
  .openapi(...setStatus)
  .openapi(...setBoard)
  .openapi(...setOwner)
  .openapi(...setTags)
  .openapi(...patchTags)
  .openapi(...deletePost)
  .openapi(...restorePost)
  .openapi(...listActivity);
