import {
  attachment,
  attachmentIds,
  attachmentFields,
  readAttachments,
  saveAttachments,
} from "./attachments";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { PostId, PrincipalId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
} from "../../../openapi";
import { principal } from "../../../database/quills/schema/auth";
import { postTags } from "../../../database/quills/schema/boards";
import { postSubscriptions } from "../../../database/quills/schema/notifications";
import {
  postComments,
  postEditHistory,
  postTagAssignments,
  posts,
  postVotes,
} from "../../../database/quills/schema/posts";
import { postStatuses } from "../../../database/quills/schema/statuses";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import {
  afterCursor,
  idList as queryIdList,
  randomSort,
  sorts,
} from "../../feedback/post-filters";
import {
  checkValues,
  fieldValueItem,
  fieldValuesInput,
  toItems,
  valuesFor,
} from "../../feedback/custom-fields";
import { notFound, notTest, relatedPosts } from "../../feedback/visibility";
import { unfollowPost } from "../../delivery/post-subscriptions";
import { claimReceipt } from "./receipts";
import {
  activity,
  capabilities,
  defaultStatus,
  findPost,
  forbidden,
  held,
  httpUrl,
  postVisible,
  principalOf,
  shownVotes,
  STAGES,
  stageOf,
  title,
  viewerFor,
  visibleBoards,
  type Board,
  type Customer,
  type Viewer,
} from "./viewer";
import { postSearch } from "../../feedback/post-search";

// Customer post routes. Each shared factory is declared twice, with audience: "portal" here and
// with audience: "widget" in ../../widget/feedback. Writes keep the teammate invariants: the
// vote count moves with the vote row, held posts wait for review, and activity rows are written.

const postParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID (TypeID or UUID)",
    example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
  }),
});
const errors = {
  403: "The account is blocked, the portal's access rules do not admit the caller, or the board's tiers do not allow the action",
  404: "The post or board does not exist or the caller cannot see it, or the portal or widget is off",
};
const writeErrors = {
  ...errors,
  409: "The idempotency key was already used with a different payload",
};
// Customer-facing access, per audience.
const readAccess = (audience: Customer) =>
  audience === "portal"
    ? "Works without sign-in; a session cookie signs the caller in. 404 while the portal is off; 403 when a private portal does not admit the caller."
    : "Send the widget session token as `Authorization: Bearer <token>`; an anonymous session works. 404 while the widget is off; on a private portal, an anonymous session gets 403.";
const writeAccess = (audience: Customer) =>
  audience === "portal"
    ? "The caller authenticates with their session cookie; the first write creates their customer profile in the workspace."
    : "Send the widget session token as `Authorization: Bearer <token>`; an anonymous session writes only while the workspace allows anonymous interaction.";
const importance = z.enum(postVotes.importance.enumValues).openapi({
  description:
    "How much the voter needs the post: nice (nice to have), important or critical",
  example: "important",
});
const voteCount = z.number().optional().openapi({
  description:
    "Number of counted votes on the post (test customers' votes are not counted). Left out when the post's board hides vote counts.",
  example: 17,
});
/** Host-page context from the widget (RFC 0003 feature 6), kept with the post for the team. */
export const widgetMetadata = z
  .record(z.string().trim().min(1).max(64), z.string().max(500))
  .refine((map) => Object.keys(map).length <= 20, "At most 20 metadata keys")
  .optional()
  .describe(
    "Context from the host page, such as pageUrl and browser, and keys that the host app set with the widget's metadata command. Teammates read it; customers never do.",
  );

export const postItem = z.object({
  id: z.string().openapi({
    description: "Post ID",
    example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
  }),
  title: z.string().openapi({
    description: "Post title",
    example: "Dark mode for the dashboard",
  }),
  content: z.string().openapi({
    description: "Post body text; can be empty",
    example: "The dashboard is hard to read at night.",
  }),
  board: z
    .object({
      id: z.string().openapi({
        description: "Board ID",
        example: "board_01m8rxmftrfzvv1w9eq8gdrwzq",
      }),
      name: z
        .string()
        .openapi({ description: "Board name", example: "Feature requests" }),
      slug: z
        .string()
        .openapi({ description: "Board slug", example: "feature-requests" }),
    })
    .openapi({ description: "The board that holds the post" }),
  status: z
    .object({
      id: z.string().openapi({
        description: "Post status ID",
        example: "post_status_01m8rxmftrfzvv1w9k18evzkhr",
      }),
      name: z
        .string()
        .openapi({ description: "Status name", example: "Planned" }),
      color: z.string().openapi({
        description: "Status color as a hex code",
        example: "#a855f7",
      }),
    })
    .nullable()
    .openapi({ description: "The post's current status. Null: no status." }),
  stage: z.enum(STAGES).nullable().openapi({
    description:
      "Public stage of the post's status: open (no status or another active status), planned, in_progress or shipped (a complete status). Null for a closed status.",
    example: "planned",
  }),
  author: z
    .object({
      name: z.string().nullable().openapi({
        description: "Author's display name. Null for an anonymous author.",
        example: "Jane Cooper",
      }),
      avatarUrl: z.string().nullable().openapi({
        description:
          "Author's avatar URL (http or https). Null for an anonymous author or when none is set.",
        example: "https://example.com/avatars/jane.png",
      }),
      isTeamMember: z.boolean().openapi({
        description: "Whether the author is a teammate of the workspace",
      }),
    })
    .openapi({ description: "The post's author as customers see them" }),
  voteCount,
  commentCount: z.number().openapi({
    description: "Comment count stored on the post",
    example: 4,
  }),
  pending: z.boolean().openapi({
    description:
      "Whether this is the caller's own post that waits for moderation review",
  }),
  isAuthor: z
    .boolean()
    .openapi({ description: "Whether the caller wrote the post" }),
  voted: z.boolean().openapi({
    description:
      "Whether the caller voted on the post; a vote on a post merged into it counts",
  }),
  following: z.boolean().openapi({
    description: "Whether the caller follows the post's status changes",
  }),
  tags: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "Post tag ID",
          example: "post_tag_01m8rxmftrfzvv1w9sa0v3a098",
        }),
        name: z
          .string()
          .openapi({ description: "Tag name", example: "Mobile" }),
        color: z.string().openapi({
          description: "Tag color as a hex code",
          example: "#6b7280",
        }),
      }),
    )
    .openapi({ description: "The post's public tags, by name" }),
  createdAt: responseTimestamp.openapi({
    description: "When the post was created",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const postDetail = postItem.extend({
  attachments: z
    .array(attachment)
    .openapi({ description: "Files attached to the post, oldest first" }),
  canVote: z.boolean().openapi({
    description: "Whether the board's tiers let the caller vote on the post",
  }),
  canComment: z.boolean().openapi({
    description:
      "Whether the caller may comment now: the board allows it, comments are not locked, the post is not merged, and on an author-only board the caller wrote the post",
  }),
  canEdit: z.boolean().openapi({
    description:
      "Whether the caller may edit the post: only its author, and only before votes, comments, a merge or a team review unless the workspace allows edits after engagement",
  }),
  canDelete: z.boolean().openapi({
    description:
      "Whether the caller may delete the post: only its author, and only before votes, any comment, a merge or a team review unless the workspace allows deletes after engagement",
  }),
  isCommentsLocked: z
    .boolean()
    .openapi({ description: "Whether the team locked comments on the post" }),
  authorOnlyReplies: z.boolean().openapi({
    description:
      "Whether the board lets only the post's author comment among customers",
  }),
  mergedInto: z
    .object({
      id: z.string().openapi({
        description: "ID of the post this post was merged into",
        example: "post_01m8rxmftrfzvv1w90xc0akc8b",
      }),
      title: z.string().openapi({
        description: "Title of that post",
        example: "Dark theme",
      }),
    })
    .nullable()
    .openapi({
      description:
        "The post this post was merged into. Null when it is not merged or the caller cannot see that post.",
    }),
  importance: importance.nullable().openapi({
    description:
      "How much the caller needs the post, when the caller voted and said so",
  }),
  customFields: z
    .array(
      fieldValueItem.extend({
        label: z.string().openapi({
          description: "The custom field's label, as the board defines it",
          example: "Company size",
        }),
      }),
    )
    .openapi({
      description:
        "The post's values of the board's public custom fields, in the board's order. Internal fields are never included.",
    }),
});

const fields = {
  id: posts.id,
  boardId: posts.boardId,
  title: posts.title,
  content: posts.content,
  principalId: posts.principalId,
  voteCount: posts.voteCount,
  commentCount: posts.commentCount,
  moderationState: posts.moderationState,
  createdAt: posts.createdAt,
  authorName: principal.displayName,
  authorType: principal.type,
  authorAvatar: principal.avatarUrl,
  authorTeammate: principal.kaneoUserId,
  statusId: postStatuses.id,
  statusName: postStatuses.name,
  statusColor: postStatuses.color,
  statusSlug: postStatuses.slug,
  statusCategory: postStatuses.category,
};

const selectPosts = (db: Database, where: SQL | undefined) =>
  db
    .select(fields)
    .from(posts)
    .leftJoin(principal, eq(principal.id, posts.principalId))
    .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
    .where(where)
    .$dynamic();
type Row = Awaited<
  ReturnType<ReturnType<typeof selectPosts>["execute"]>
>[number];

/** The caller's votes on these posts, counted on the post a merged post points to. */
async function votedOf(db: Database, viewer: Viewer, ids: PostId[]) {
  if (!viewer.principalId || !ids.length) return new Set<string>();
  const rows = await db
    .select({ id: posts.id, canonical: posts.canonicalPostId })
    .from(postVotes)
    .innerJoin(posts, eq(posts.id, postVotes.postId))
    .where(
      and(
        eq(postVotes.principalId, viewer.principalId),
        isNull(posts.deletedAt),
        or(inArray(posts.id, ids), inArray(posts.canonicalPostId, ids)),
      ),
    );
  return new Set(rows.map((row) => String(row.canonical ?? row.id)));
}

/** Rows in the public shape: public tags, the caller's vote and follow flags, no principal IDs. */
async function present(
  db: Database,
  viewer: Viewer,
  boardList: Board[],
  rows: Row[],
) {
  const ids = rows.map((row) => row.id);
  const tags = ids.length
    ? await db
        .select({
          postId: postTagAssignments.postId,
          id: postTags.id,
          name: postTags.name,
          color: postTags.color,
        })
        .from(postTagAssignments)
        .innerJoin(postTags, eq(postTags.id, postTagAssignments.tagId))
        .where(
          and(
            inArray(postTagAssignments.postId, ids),
            isNull(postTags.deletedAt),
            eq(postTags.isPublic, true),
          ),
        )
        .orderBy(asc(postTags.name))
    : [];
  const voted = await votedOf(db, viewer, ids);
  const following = new Set(
    viewer.principalId && ids.length
      ? (
          await db
            .select({ id: postSubscriptions.postId })
            .from(postSubscriptions)
            .where(
              and(
                eq(postSubscriptions.principalId, viewer.principalId),
                inArray(postSubscriptions.postId, ids),
                eq(postSubscriptions.notifyStatusChanges, true),
              ),
            )
        ).map((row) => String(row.id))
      : [],
  );
  return rows.map((row) => {
    const board = boardList.find((b) => b.id === row.boardId)!;
    const anonymous = row.authorType === "anonymous";
    const status = row.statusId
      ? { slug: row.statusSlug!, category: row.statusCategory! }
      : null;
    return {
      id: row.id,
      title: row.title,
      content: row.content,
      board: { id: board.id, name: board.name, slug: board.slug },
      status: row.statusId
        ? { id: row.statusId, name: row.statusName!, color: row.statusColor! }
        : null,
      stage: stageOf(status),
      author: {
        name: anonymous ? null : (row.authorName ?? null),
        avatarUrl: anonymous ? null : httpUrl(row.authorAvatar),
        isTeamMember: !!row.authorTeammate,
      },
      ...shownVotes(board, row.voteCount),
      commentCount: row.commentCount,
      pending: row.moderationState === "pending",
      isAuthor: !!viewer.principalId && row.principalId === viewer.principalId,
      voted: voted.has(row.id),
      following: following.has(row.id),
      tags: tags
        .filter((tag) => tag.postId === row.id)
        .map(({ id, name, color }) => ({ id, name, color })),
      createdAt: row.createdAt,
    };
  });
}

async function presentOne(
  db: Database,
  viewer: Viewer,
  boardList: Board[],
  id: PostId,
) {
  const rows = await selectPosts(db, eq(posts.id, id)).limit(1);
  return (await present(db, viewer, boardList, rows))[0]!;
}

/** The public stage as a status condition; the caller left-joins post_statuses. */
function stageWhere(stage: (typeof STAGES)[number]): SQL {
  const live = notInArray(postStatuses.category, ["complete", "closed"]);
  if (stage === "shipped") return eq(postStatuses.category, "complete");
  if (stage !== "open") return and(live, eq(postStatuses.slug, stage))!;
  return or(
    isNull(posts.statusId),
    and(live, notInArray(postStatuses.slug, ["planned", "in_progress"])),
  )!;
}

/**
 * The source's edit and delete rules for the author: without the engagement settings, a post
 * that the team reviewed (a status other than the default), that has posts merged into it, or
 * that has votes or comments from others cannot change. Delete also refuses any comment. Votes
 * by the author do not count. Only engagement the author can see counts, so a private note,
 * a held comment or a test customer's vote never shows through a refusal.
 */
async function ownership(
  db: Database,
  viewer: Viewer,
  post: { id: PostId; principalId: string; statusId: string | null },
) {
  const me = viewer.principalId;
  if (!me || post.principalId !== me)
    return { canEdit: false, canDelete: false, reason: "own" as const };
  const reviewed =
    post.statusId !== null && post.statusId !== (await defaultStatus(db));
  const publicComment = and(
    eq(postComments.postId, post.id),
    isNull(postComments.deletedAt),
    eq(postComments.isPrivate, false),
    eq(postComments.moderationState, "published"),
  );
  const [row] = await db
    .select({
      votes: sql<boolean>`exists (select 1 from ${postVotes} where ${and(eq(postVotes.postId, post.id), ne(postVotes.principalId, me), notTest(postVotes.principalId))})`,
      merged: sql<boolean>`exists (select 1 from ${posts} merged where merged.canonical_post_id = ${sql.param(post.id, posts.id)} and merged.deleted_at is null)`,
      others: sql<boolean>`exists (select 1 from ${postComments} where ${and(publicComment, ne(postComments.principalId, me), notTest(postComments.principalId))})`,
      comments: sql<boolean>`exists (select 1 from ${postComments} where ${publicComment})`,
    })
    .from(posts)
    .where(eq(posts.id, post.id));
  const engaged = reviewed || row!.votes || row!.merged;
  return {
    canEdit: viewer.allowEdit || (!engaged && !row!.others),
    canDelete: viewer.allowDelete || (!engaged && !row!.comments),
    reason: "engagement" as const,
  };
}

export const listPosts = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/posts`,
    operationId: `listQuills${title(audience)}Posts`,
    summary: "List the feedback posts that the caller may see",
    description: `Lists one page of posts on the boards that the caller may see. Merged, deleted, hidden, test-customer and other people's held posts are left out; the caller's own held posts are marked pending. stage maps statuses to open, planned, in_progress and shipped; a closed status has no stage. Cursor pagination: pass nextCursor as cursor with the same filters and sort. ${readAccess(audience)}`,
    action: "read",
    query: z.object({
      boardId: flexibleToTypeIdSchema("board").optional().openapi({
        description:
          "Only posts on this board. Absent: every board that the caller may see.",
        example: "board_01m8rxmftrfzvv1w9eq8gdrwzq",
      }),
      boardIds: queryIdList("board"),
      stage: z.enum(STAGES).optional().openapi({
        description: "Only posts in this public stage",
        example: "planned",
      }),
      search: z.string().trim().min(1).max(200).optional().openapi({
        description:
          "Search text matched against titles and bodies: web search syntax (quoted phrases, OR, -word to exclude), word prefixes and close spellings of title words",
        example: "dark mode",
      }),
      sort: z.enum(["newest", "oldest", "votes", "random"]).optional().openapi({
        description:
          "Post order. newest and oldest: by creation time. votes: most votes first. Without sort: the default sort of the board that boardId names, else newest. random is the same order for one caller for one UTC day.",
        example: "votes",
      }),
      cursor: flexibleToTypeIdSchema("post").optional().openapi({
        description:
          "nextCursor from the previous page. Must be a post the caller can see (404 otherwise).",
        example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
      }),
      limit: pagingNumber(1, 50, 20).openapi({
        description: "Maximum number of posts to return",
        example: 20,
      }),
    }),
    response: z.object({
      items: z
        .array(postItem)
        .openapi({ description: "Posts in the requested order" }),
      nextCursor: z.string().nullable().openapi({
        description:
          "Cursor for the next page: the ID of the last post on this page. Null on the last page.",
        example: "post_01m8rxmftrfzvv1w90xc0akc8b",
      }),
      hasMore: z
        .boolean()
        .openapi({ description: "Whether another page follows this one" }),
    }),
    responseDescription: "One page of posts",
    errors,
    handler: async ({ db, caller, query }) => {
      const viewer = await viewerFor(db, audience, caller);
      const boardList = await visibleBoards(db, viewer);
      const board = query.boardId
        ? boardList.find((b) => b.id === query.boardId)
        : undefined;
      if (query.boardId && !board) throw notFound("Board");
      const allowed = query.boardIds ? new Set(query.boardIds) : null;
      const scopedBoards = allowed
        ? boardList.filter((b) => allowed.has(b.id))
        : boardList;
      // A cursor is a post the caller can see; a hidden one is 404, not a probe.
      if (query.cursor) await findPost(db, viewer, scopedBoards, query.cursor);
      const name = query.sort ?? board?.voting.defaultSort ?? "newest";
      const sort =
        name === "random"
          ? randomSort(
              `${viewer.principalId ?? "anonymous"}:${new Date().toISOString().slice(0, 10)}`,
            )
          : sorts[name];
      const rows = await selectPosts(
        db,
        and(
          postVisible(
            viewer,
            scopedBoards.map((b) => b.id),
          ),
          isNull(posts.canonicalPostId),
          query.boardId && eq(posts.boardId, query.boardId),
          query.stage && stageWhere(query.stage),
          query.search ? postSearch(query.search) : undefined,
          query.cursor && afterCursor(query.cursor, sort),
        ),
      )
        .orderBy(...sort.order)
        .limit(query.limit + 1);
      const items = await present(
        db,
        viewer,
        boardList,
        rows.slice(0, query.limit),
      );
      const hasMore = rows.length > query.limit;
      return { items, nextCursor: hasMore ? items.at(-1)!.id : null, hasMore };
    },
  });

export const similarPosts = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/posts/similar`,
    operationId: `findQuills${title(audience)}SimilarPosts`,
    summary: "Find visible posts with a title like the given text",
    // Each call ranks every match; bound how often one client can ask.
    rateLimit: { limit: 60, windowSeconds: 60 },
    description: `Finds visible, unmerged posts whose title or body shares any word with the given text (English full-text match), best match first, then most votes; use it to suggest duplicates before submitting. Limited to 60 requests per minute per client IP and workspace. ${readAccess(audience)}`,
    action: "read",
    query: z.object({
      title: z.string().trim().min(3).max(200).openapi({
        description: "Text to match, usually the title of a draft post",
        example: "Export to CSV",
      }),
      boardIds: queryIdList("board"),
      limit: pagingNumber(1, 10, 5).openapi({
        description: "Maximum number of matches",
        example: 5,
      }),
    }),
    response: z.object({
      items: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Post ID",
              example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
            }),
            title: z
              .string()
              .openapi({ description: "Post title", example: "CSV export" }),
            voteCount,
            stage: z.enum(STAGES).nullable().openapi({
              description:
                "Public stage of the post's status. Null for a closed status.",
              example: "open",
            }),
            board: z
              .object({
                id: z.string().openapi({
                  description: "Board ID",
                  example: "board_01m8rxmftrfzvv1w9eq8gdrwzq",
                }),
                slug: z.string().openapi({
                  description: "Board slug",
                  example: "feature-requests",
                }),
              })
              .openapi({ description: "The board that holds the post" }),
          }),
        )
        .openapi({ description: "Matching posts, best match first" }),
    }),
    responseDescription: "Similar posts",
    handler: async ({ db, caller, query }) => {
      const viewer = await viewerFor(db, audience, caller);
      const boardList = await visibleBoards(db, viewer);
      const allowed = query.boardIds ? new Set(query.boardIds) : null;
      const scopedBoardIds = (
        allowed ? boardList.filter((b) => allowed.has(b.id)) : boardList
      ).map((b) => b.id);
      if (!scopedBoardIds.length) return { items: [] };
      // plainto_tsquery sanitizes the text; joining its terms with | matches any word.
      const tsquery = sql`replace(plainto_tsquery('english', ${query.title})::text, '&', '|')::tsquery`;
      const rows = await db
        .select({
          id: posts.id,
          title: posts.title,
          voteCount: posts.voteCount,
          boardId: posts.boardId,
          slug: postStatuses.slug,
          category: postStatuses.category,
        })
        .from(posts)
        .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
        .where(
          and(
            postVisible(viewer, scopedBoardIds),
            isNull(posts.canonicalPostId),
            sql`${posts.searchVector} @@ ${tsquery}`,
          ),
        )
        .orderBy(
          desc(sql`ts_rank(${posts.searchVector}, ${tsquery})`),
          desc(posts.voteCount),
          asc(posts.id),
        )
        .limit(query.limit);
      return {
        items: rows.map((row) => {
          const board = boardList.find((b) => b.id === row.boardId)!;
          return {
            id: row.id,
            title: row.title,
            ...shownVotes(board, row.voteCount),
            stage: stageOf(
              row.slug ? { slug: row.slug, category: row.category! } : null,
            ),
            board: { id: board.id, slug: board.slug },
          };
        }),
      };
    },
  });

export const getPost = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/posts/{postId}`,
    operationId: `getQuills${title(audience)}Post`,
    summary: "Get a feedback post with the caller's permissions on it",
    description: `Returns a visible post with its attachments, public custom field values and the caller's permissions on it (vote, comment, edit, delete), plus the caller's vote importance. mergedInto names the post that a merged post points to when the caller can see it. ${readAccess(audience)}`,
    action: "read",
    params: postParams,
    response: postDetail,
    responseDescription: "The post",
    errors,
    handler: async ({ db, caller, params }) => {
      const viewer = await viewerFor(db, audience, caller);
      const boardList = await visibleBoards(db, viewer);
      const post = await findPost(db, viewer, boardList, params.postId);
      const [merged] = post.canonicalPostId
        ? await db
            .select({ id: posts.id, title: posts.title })
            .from(posts)
            .where(
              and(
                eq(posts.id, post.canonicalPostId),
                postVisible(
                  viewer,
                  boardList.map((b) => b.id),
                ),
              ),
            )
        : [];
      const can = capabilities(viewer, post.board.access);
      const owner = await ownership(db, viewer, post);
      const isAuthor = owner.reason === "engagement";
      const [mine] = viewer.principalId
        ? await db
            .select({ importance: postVotes.importance })
            .from(postVotes)
            .where(
              and(
                eq(postVotes.principalId, viewer.principalId),
                inArray(
                  postVotes.postId,
                  relatedPosts(db, post.canonicalPostId ?? post.id),
                ),
              ),
            )
            .limit(1)
        : [];
      const [stored] = await db
        .select({ values: posts.customFieldValues })
        .from(posts)
        .where(eq(posts.id, post.id));
      const boardFields =
        boardList.find((b) => b.id === post.board.id)?.fields ?? [];
      const values = valuesFor(boardFields, stored?.values);
      return {
        ...(await presentOne(db, viewer, boardList, post.id)),
        customFields: toItems(boardFields, values).map((item) => ({
          ...item,
          label: boardFields.find((field) => field.key === item.key)!.label,
        })),
        attachments: (await readAttachments(db, { postIds: [post.id] })).map(
          attachmentFields,
        ),
        canVote: can.canVote,
        canComment:
          can.canComment &&
          !post.isCommentsLocked &&
          !post.canonicalPostId &&
          (!post.board.access.authorOnly || isAuthor),
        canEdit: owner.canEdit,
        canDelete: owner.canDelete,
        isCommentsLocked: post.isCommentsLocked,
        authorOnlyReplies: post.board.access.authorOnly,
        mergedInto: merged ?? null,
        importance: mine?.importance ?? null,
      };
    },
  });

export const createPost = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    ensureCustomer: audience === "portal",
    method: "post",
    path: `/${audience}/posts`,
    operationId: `createQuills${title(audience)}Post`,
    summary: "Submit a feedback post",
    description: `Creates a post as the caller. Without boardId, the first board (by name) that accepts the caller's submissions. Without title, the first line of content; with AI configured and neither title nor boardId sent, a job then writes a short title and may move the post to a board with the same access rules. customFields must hold a value for each required public field of the board (see the board list); 400 for a missing, unknown or wrongly typed value. The author's vote and subscription are added. A held post waits for review and is visible only to its author. idempotencyKey returns the first post for a repeated request; another payload under the same key is 409. Records a post.created event. Limited to 20 requests per 10 minutes per client IP and workspace. ${writeAccess(audience)}`,
    action: "create",
    rateLimit: { limit: 20, windowSeconds: 600 },
    body: z
      .object({
        boardId: flexibleToTypeIdSchema("board").optional().openapi({
          description:
            "Board to post on. Absent: the first board, by name, that accepts the caller's submissions.",
          example: "board_01m8rxmftrfzvv1w9eq8gdrwzq",
        }),
        title: z.string().trim().min(1).max(200).optional().openapi({
          description:
            "Post title. Absent: the first line of content, cut to 200 characters.",
          example: "Dark mode for the dashboard",
        }),
        content: z.string().trim().max(10000).openapi({
          description: "Post body text; may be empty when title is set",
          example: "The dashboard is hard to read at night.",
        }),
        attachmentIds,
        idempotencyKey: z.string().min(1).max(128).optional().openapi({
          description:
            "Client-chosen key that makes a retry safe for 24 hours: the same key and payload return the first post with replayed true; the same key with another payload is 409",
          example: "8f14e45f-ceea-467f-a8f4-6c2f9a0b1d3e",
        }),
        customFields: fieldValuesInput.optional(),
        ...(audience === "widget" && { metadata: widgetMetadata }),
      })
      .refine((body) => body.title || body.content, {
        message: "Provide a title or content",
      }),
    response: postItem.extend({
      replayed: z.boolean().openapi({
        description:
          "True when an earlier request with the same idempotencyKey created the post; nothing new was written",
      }),
    }),
    responseDescription: "The created post",
    errors: {
      ...writeErrors,
      400: "A custom field value is missing, unknown or of the wrong type",
      404: "The board does not exist, the caller cannot see it or no board accepts the caller's submissions, an attachment is not the caller's unused feedback upload, or the portal or widget is off",
    },
    event: (input, result) =>
      !result.replayed && {
        type: "post.created",
        entityType: "post",
        entityId: result.id,
        payload: {
          boardId: result.board.id,
          // One sentence and no board: the AI job may write a title and pick a like board.
          ...(!input.body.title && !input.body.boardId && { untitled: "true" }),
        },
      },
    handler: async ({ db, caller, body }) => {
      const viewer = await viewerFor(db, audience, caller);
      const me = principalOf(viewer);
      const boardList = await visibleBoards(db, viewer);
      const board = body.boardId
        ? boardList.find((b) => b.id === body.boardId)
        : boardList.find((b) => capabilities(viewer, b.access).canSubmit);
      if (!board) throw notFound("Board");
      if (!capabilities(viewer, board.access).canSubmit)
        throw forbidden("Submissions are not open to you on this board");
      // board.fields holds the public fields only: an internal key is an unknown field here.
      const customFieldValues = checkValues(board.fields, body.customFields, {
        team: false,
      });
      const postTitle =
        body.title ?? body.content.split("\n")[0]!.trim().slice(0, 200);
      const sent = (body as { metadata?: Record<string, string> }).metadata;
      const metadata = sent && Object.keys(sent).length ? sent : undefined;
      const receipt = body.idempotencyKey
        ? await claimReceipt(db, "post", me, body.idempotencyKey, {
            boardId: board.id,
            title: postTitle,
            content: body.content,
            ...(body.attachmentIds?.length
              ? { attachmentIds: JSON.stringify(body.attachmentIds) }
              : {}),
            ...(customFieldValues && {
              customFields: JSON.stringify(customFieldValues),
            }),
          })
        : null;
      if (receipt?.replayOf) {
        // The first post may have left the caller's sight since: 404, not a stale copy.
        const first = await findPost(
          db,
          viewer,
          boardList,
          receipt.replayOf as PostId,
        );
        return {
          ...(await presentOne(db, viewer, boardList, first.id)),
          replayed: true,
        };
      }
      const pending = held(
        viewer,
        board.access,
        "post",
        `${postTitle}\n${body.content}`,
      );
      const [post] = await db
        .insert(posts)
        .values({
          boardId: board.id,
          title: postTitle,
          content: body.content,
          statusId: await defaultStatus(db),
          principalId: me,
          // A test customer's vote is kept but not counted, as on the teammate path.
          voteCount: viewer.isTest ? 0 : 1,
          moderationState: pending ? "pending" : "published",
          widgetMetadata: metadata,
          customFieldValues,
        })
        .returning({ id: posts.id });
      const postId = post!.id;
      await saveAttachments(db, me, { postId }, body.attachmentIds);
      await db.insert(postVotes).values({ postId, principalId: me });
      await db
        .insert(postSubscriptions)
        .values({ postId, principalId: me, reason: "author" });
      await activity(db, me, postId, "post.created", { boardName: board.name });
      await receipt?.finish(postId);
      return {
        ...(await presentOne(db, viewer, boardList, postId)),
        replayed: false,
      };
    },
  });

const editPost = defineQuillsRoute({
  audience: "portal",
  ensureCustomer: true,
  method: "put",
  path: "/portal/posts/{postId}",
  operationId: "editQuillsPortalOwnPost",
  summary: "Edit the caller's own post",
  description:
    "Replaces the title and body of the caller's own post. Only the author. Without allowEditAfterEngagement, a reviewed or merged-into post or one with votes or comments from others is 403. The previous text goes to the edit history. The new text goes through moderation again: a held edit takes the post back to review. Records a post.updated event. Limited to 30 requests per 10 minutes per client IP and workspace. The caller authenticates with their session cookie.",
  action: "update",
  rateLimit: { limit: 30, windowSeconds: 600 },
  params: postParams,
  body: z.object({
    title: z.string().trim().min(1).max(200).openapi({
      description: "New post title",
      example: "Dark mode for the dashboard",
    }),
    content: z.string().trim().max(10000).openapi({
      description: "New post body text",
      example: "The dashboard is hard to read at night.",
    }),
    attachmentIds,
  }),
  response: postItem,
  responseDescription: "The edited post",
  errors: {
    403: "The account is blocked, the portal does not admit the caller, the caller is not the author, or the post already has votes, comments, a merge or a team review",
    404: "The post does not exist or the caller cannot see it, an attachment is not the caller's unused feedback upload, or the portal is off",
  },
  event: ({ params }) => ({
    type: "post.updated",
    entityType: "post",
    entityId: params.postId,
    payload: { fields: "title,content" },
  }),
  handler: async ({ db, caller, params, body }) => {
    const viewer = await viewerFor(db, "portal", caller);
    const me = principalOf(viewer);
    const boardList = await visibleBoards(db, viewer);
    // The row lock keeps a parallel edit or vote from slipping past the engagement rule.
    await db
      .select({ id: posts.id })
      .from(posts)
      .where(eq(posts.id, params.postId))
      .for("update");
    const post = await findPost(db, viewer, boardList, params.postId);
    const owner = await ownership(db, viewer, post);
    if (owner.reason === "own")
      throw forbidden("You can only edit your own posts");
    if (!owner.canEdit)
      throw forbidden(
        "Posts with votes, comments or a team review cannot be edited",
      );
    await db.insert(postEditHistory).values({
      postId: post.id,
      editorPrincipalId: me,
      previousTitle: post.title,
      previousContent: post.content,
    });
    await db
      .update(posts)
      .set({
        title: body.title,
        content: body.content,
        contentJson: null,
        ...(held(
          viewer,
          post.board.access,
          "post",
          `${body.title}\n${body.content}`,
        ) && { moderationState: "pending" as const }),
        updatedAt: new Date(),
      })
      .where(eq(posts.id, post.id));
    await saveAttachments(db, me, { postId: post.id }, body.attachmentIds);
    return presentOne(db, viewer, boardList, post.id);
  },
});

const deletePost = defineQuillsRoute({
  audience: "portal",
  ensureCustomer: true,
  method: "delete",
  path: "/portal/posts/{postId}",
  operationId: "deleteQuillsPortalOwnPost",
  summary: "Delete the caller's own post",
  description:
    "Soft-deletes the caller's own post. Only the author. Without allowDeleteAfterEngagement, a reviewed or merged-into post or one with votes from others or any comment is 403. Records a post.deleted event. Limited to 30 requests per 10 minutes per client IP and workspace. The caller authenticates with their session cookie.",
  action: "delete",
  rateLimit: { limit: 30, windowSeconds: 600 },
  params: postParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted post",
      example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
    }),
  }),
  responseDescription: "The deleted post",
  errors: {
    403: "The account is blocked, the portal does not admit the caller, the caller is not the author, or the post already has votes, comments, a merge or a team review",
    404: "The post does not exist or the caller cannot see it, or the portal is off",
  },
  event: ({ params }) => ({
    type: "post.deleted",
    entityType: "post",
    entityId: params.postId,
  }),
  handler: async ({ db, caller, params }) => {
    const viewer = await viewerFor(db, "portal", caller);
    const me = principalOf(viewer);
    const boardList = await visibleBoards(db, viewer);
    await db
      .select({ id: posts.id })
      .from(posts)
      .where(eq(posts.id, params.postId))
      .for("update");
    const post = await findPost(db, viewer, boardList, params.postId);
    const owner = await ownership(db, viewer, post);
    if (owner.reason === "own")
      throw forbidden("You can only delete your own posts");
    if (!owner.canDelete)
      throw forbidden(
        "Posts with votes, comments or a team review cannot be deleted",
      );
    await db
      .update(posts)
      .set({ deletedAt: new Date(), deletedByPrincipalId: me })
      .where(eq(posts.id, post.id));
    await activity(db, me, post.id, "post.deleted");
    return { id: post.id };
  },
});

export const setVote = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    ensureCustomer: audience === "portal",
    method: "put",
    path: `/${audience}/posts/{postId}/vote`,
    operationId: `setQuills${title(audience)}Vote`,
    summary: "Set the caller's vote on a post",
    description: `Sets whether the caller votes on a post. Desired state, not a toggle: a retry changes nothing. A vote on a merged post counts on the post it was merged into. changed is false when the vote was already in that state. importance (only with voted: true) says how much the caller needs the post; without it, a stored importance stays. Removing the vote removes its importance. Records post.voted or post.unvoted when the vote changed, and post.vote_importance_set when the importance changed. Limited to 120 requests per 10 minutes per client IP and workspace. ${writeAccess(audience)}`,
    action: "update",
    rateLimit: { limit: 120, windowSeconds: 600 },
    params: postParams,
    body: z
      .object({
        voted: z.boolean().openapi({
          description: "Desired state: true to vote, false to remove the vote",
          example: true,
        }),
        importance: importance.optional().openapi({
          description:
            "How much the caller needs the post. Only with voted true; absent: a stored importance stays.",
        }),
      })
      .refine((body) => body.voted || body.importance === undefined, {
        message: "importance needs voted: true",
        path: ["importance"],
      }),
    response: z.object({
      postId: z.string().openapi({
        description:
          "ID of the post that holds the vote: for a merged post, the post it was merged into",
        example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
      }),
      voted: z
        .boolean()
        .openapi({ description: "Whether the caller now votes on the post" }),
      voteCount,
      changed: z.boolean().openapi({
        description:
          "Whether this request added or removed a vote; false when the vote was already in that state",
      }),
      importance: importance.nullable().openapi({
        description:
          "The caller's stored importance. Null when the caller does not vote or set none.",
      }),
    }),
    responseDescription: "The vote state",
    errors,
    event: (_input, result, raw) => [
      ...(result.changed
        ? [
            {
              type: result.voted
                ? ("post.voted" as const)
                : ("post.unvoted" as const),
              entityType: "post" as const,
              entityId: result.postId,
            },
          ]
        : []),
      ...((raw as { importanceSet?: PrincipalId }).importanceSet
        ? [
            {
              type: "post.vote_importance_set" as const,
              entityType: "post" as const,
              entityId: result.postId,
              payload: {
                importance: result.importance!,
                principalId: (raw as { importanceSet: PrincipalId })
                  .importanceSet,
              },
            },
          ]
        : []),
    ],
    handler: async ({ db, caller, params, body }) => {
      const viewer = await viewerFor(db, audience, caller);
      const me = principalOf(viewer);
      const boardList = await visibleBoards(db, viewer);
      let post = await findPost(db, viewer, boardList, params.postId);
      if (post.canonicalPostId)
        post = await findPost(db, viewer, boardList, post.canonicalPostId);
      if (!capabilities(viewer, post.board.access).canVote)
        throw forbidden("Voting is not open to you on this board");
      const mine = and(
        eq(postVotes.principalId, me),
        inArray(postVotes.postId, relatedPosts(db, post.id)),
      );
      let changed: boolean;
      let importanceSet = false;
      if (body.voted) {
        const [existing] = await db
          .select({ id: postVotes.id })
          .from(postVotes)
          .where(mine)
          .limit(1);
        // The unique (post, principal) index decides between two parallel votes.
        changed =
          !existing &&
          (
            await db
              .insert(postVotes)
              .values({
                postId: post.id,
                principalId: me,
                importance: body.importance,
              })
              .onConflictDoNothing()
              .returning({ id: postVotes.id })
          ).length > 0;
        if (changed) importanceSet = body.importance !== undefined;
        else if (body.importance)
          importanceSet =
            (
              await db
                .update(postVotes)
                .set({ importance: body.importance, updatedAt: new Date() })
                .where(
                  and(
                    mine,
                    or(
                      isNull(postVotes.importance),
                      ne(postVotes.importance, body.importance),
                    ),
                  ),
                )
                .returning({ id: postVotes.id })
            ).length > 0;
      } else
        changed =
          (
            await db
              .delete(postVotes)
              .where(mine)
              .returning({ id: postVotes.id })
          ).length > 0;
      if (body.voted && changed) {
        const { checkVoteBurst } = await import("../../feedback/hygiene");
        await checkVoteBurst(db, post.id);
      }
      const [moved] = changed
        ? await db
            .update(posts)
            .set({
              voteCount: sql`greatest(0, ${posts.voteCount} + ${body.voted ? 1 : -1})`,
            })
            .where(and(eq(posts.id, post.id), notTest(me)))
            .returning({ voteCount: posts.voteCount })
        : [];
      const [current] = moved
        ? [moved]
        : await db
            .select({ voteCount: posts.voteCount })
            .from(posts)
            .where(eq(posts.id, post.id));
      // Read after the writes: a parallel request may have set the importance.
      const [stored] = body.voted
        ? await db
            .select({ importance: postVotes.importance })
            .from(postVotes)
            .where(mine)
            .limit(1)
        : [];
      return {
        postId: post.id,
        voted: body.voted,
        ...shownVotes(post.board, current!.voteCount),
        changed,
        importance: stored?.importance ?? null,
        // For the event only; the response schema leaves it out.
        ...(importanceSet && { importanceSet: me }),
      };
    },
  });

export const setFollow = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    ensureCustomer: audience === "portal",
    method: "put",
    path: `/${audience}/posts/{postId}/follow`,
    operationId: `setQuills${title(audience)}Follow`,
    summary: "Follow or unfollow a post",
    description: `Sets whether the caller follows a post. Desired state, so a retry changes nothing. Following records interest in comments and status changes; it is not consent to other mail. Following again after an unsubscribe turns comment and status notices back on. Records no event. Limited to 120 requests per 10 minutes per client IP and workspace. ${writeAccess(audience)}`,
    action: "update",
    rateLimit: { limit: 120, windowSeconds: 600 },
    params: postParams,
    body: z.object({
      following: z.boolean().openapi({
        description: "Desired state: true to follow, false to unfollow",
        example: true,
      }),
    }),
    response: z.object({
      postId: z.string().openapi({
        description: "Post ID",
        example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
      }),
      following: z
        .boolean()
        .openapi({ description: "Whether the caller now follows the post" }),
    }),
    responseDescription: "The follow state",
    errors,
    event: { none: "The caller's own subscription; no shared record changes" },
    handler: async ({ db, caller, params, body }) => {
      const viewer = await viewerFor(db, audience, caller);
      const me = principalOf(viewer);
      const boardList = await visibleBoards(db, viewer);
      const post = await findPost(db, viewer, boardList, params.postId);
      if (body.following)
        await db
          .insert(postSubscriptions)
          .values({ postId: post.id, principalId: me, reason: "manual" })
          // Following again after an unsubscribe turns the notices back on; a follower keeps their level.
          .onConflictDoUpdate({
            target: [
              postSubscriptions.workspaceId,
              postSubscriptions.postId,
              postSubscriptions.principalId,
            ],
            set: {
              notifyComments: true,
              notifyStatusChanges: true,
              updatedAt: new Date(),
            },
            setWhere: eq(postSubscriptions.notifyStatusChanges, false),
          });
      else await unfollowPost(db, post.id, me);
      return { postId: post.id, following: body.following };
    },
  });

export const votedPosts = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/voted-posts`,
    operationId: `listQuills${title(audience)}VotedPosts`,
    summary: "List the visible posts that the caller voted on",
    description: `Lists the IDs of visible posts that the caller voted on, at most 1,000, newest vote first. Empty without a customer profile. Merged posts report the post they were merged into, only when the caller can see that post. ${readAccess(audience)}`,
    action: "read",
    response: z.object({
      postIds: z.array(z.string()).openapi({
        description: "Post IDs, newest vote first, without duplicates",
        example: ["post_01m8rxmftqfzvv1w8t6rzanvpn"],
      }),
    }),
    responseDescription: "Post IDs",
    handler: async ({ db, caller }) => {
      const viewer = await viewerFor(db, audience, caller);
      if (!viewer.principalId) return { postIds: [] };
      const boardList = await visibleBoards(db, viewer);
      const rows = await db
        .select({ id: posts.id, canonical: posts.canonicalPostId })
        .from(postVotes)
        .innerJoin(posts, eq(posts.id, postVotes.postId))
        .where(
          and(
            eq(postVotes.principalId, viewer.principalId),
            postVisible(
              viewer,
              boardList.map((b) => b.id),
            ),
          ),
        )
        .orderBy(desc(postVotes.createdAt), desc(postVotes.id))
        .limit(1000);
      // A merged post reports the post it was merged into, only when the caller sees that one.
      const canonical = rows.flatMap((row) =>
        row.canonical ? [row.canonical] : [],
      );
      const seen = new Set(
        canonical.length
          ? (
              await db
                .select({ id: posts.id })
                .from(posts)
                .where(
                  and(
                    inArray(posts.id, canonical),
                    postVisible(
                      viewer,
                      boardList.map((b) => b.id),
                    ),
                  ),
                )
            ).map((row) => String(row.id))
          : [],
      );
      return {
        postIds: [
          ...new Set(
            rows.flatMap((row) =>
              !row.canonical
                ? [String(row.id)]
                : seen.has(row.canonical)
                  ? [String(row.canonical)]
                  : [],
            ),
          ),
        ],
      };
    },
  });

export const userStats = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    method: "get",
    path: `/${audience}/user/stats`,
    operationId: `getQuills${title(audience)}UserStats`,
    summary: "Count the caller's own posts, comments and votes",
    description: `Counts the caller's own posts, comments and votes in the workspace. Deleted posts and comments are not counted. Zero for an account without a customer profile. ${
      audience === "portal"
        ? "The caller authenticates with their session cookie."
        : "Send the widget session token as `Authorization: Bearer <token>`."
    }`,
    action: "read",
    response: z.object({
      posts: z.number().openapi({
        description: "Number of posts the caller wrote that are not deleted",
        example: 3,
      }),
      comments: z.number().openapi({
        description: "Number of comments the caller wrote that are not deleted",
        example: 12,
      }),
      votes: z.number().openapi({
        description: "Number of votes the caller cast",
        example: 25,
      }),
    }),
    responseDescription: "The caller's activity counts",
    handler: async ({ db, caller }) => {
      const viewer = await viewerFor(db, audience, caller);
      const me = viewer.principalId;
      if (!me) return { posts: 0, comments: 0, votes: 0 };
      const [row] = await db
        .select({
          posts: sql<number>`(select count(*) from ${posts} where ${and(eq(posts.principalId, me), isNull(posts.deletedAt))})::int`,
          comments: sql<number>`(select count(*) from ${postComments} where ${and(eq(postComments.principalId, me), isNull(postComments.deletedAt))})::int`,
          votes: sql<number>`(select count(*) from ${postVotes} where ${eq(postVotes.principalId, me)})::int`,
        })
        .from(principal)
        .where(eq(principal.id, me));
      return row ?? { posts: 0, comments: 0, votes: 0 };
    },
  });

/** The routes that both audiences declare. */
export const postRoutes = (audience: Customer) =>
  apiRouter()
    .openapi(...listPosts(audience))
    .openapi(...similarPosts(audience))
    .openapi(...getPost(audience))
    .openapi(...createPost(audience))
    .openapi(...setVote(audience))
    .openapi(...setFollow(audience))
    .openapi(...votedPosts(audience))
    .openapi(...userStats(audience));

/** Edit and delete of the caller's own post: portal only, as in the source. */
export const ownPostRoutes = apiRouter()
  .openapi(...editPost)
  .openapi(...deletePost);
