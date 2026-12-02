import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { apiRouter, z } from "../../../openapi";
import { postTags } from "../../../database/quills/schema/boards";
import { posts } from "../../../database/quills/schema/posts";
import { postStatuses } from "../../../database/quills/schema/statuses";
import { defineQuillsRoute } from "../../framework/define-route";
import { DEFAULT_SORTS, VOTE_DISPLAYS } from "../../feedback/board-voting";
import {
  capabilities,
  postVisible,
  STAGES,
  stageOf,
  title,
  viewerFor,
  visibleBoards,
  type Customer,
} from "./viewer";
import { publicField } from "../../feedback/custom-fields";

// Boards with the caller's capabilities (audience: "portal" and audience: "widget"), and the
// portal's status and public tag lists. The board access matrix (tiers, segment IDs and
// moderation rules) never leaves the server; only the caller's booleans do.

export const listBoards = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path: `/${audience}/boards`,
    operationId: `listQuills${title(audience)}Boards`,
    summary: "List the boards that the caller may see, with its capabilities",
    description: `Lists the live feedback boards whose view tier and segments admit the caller, sorted by name. Boards linked to a project are never listed. With counts=true, postCount counts the posts that the caller may see; otherwise it is null. canSubmit, canVote and canComment apply the board's tiers and, for a visitor without sign-in, the workspace's anonymous switch. ${
      audience === "portal"
        ? "Works without sign-in; a session cookie signs the caller in. 404 while the portal is off; 403 when a private portal does not admit the caller."
        : "Send the widget session token as `Authorization: Bearer <token>`; an anonymous session works. 404 while the widget is off; on a private portal, an anonymous session gets 403."
    }`,
    action: "read",
    query: z.object({
      counts: z.enum(["true", "false"]).default("false").openapi({
        description:
          "true: count each board's visible posts into postCount, which scans every visible post. false: postCount is null.",
        example: "true",
      }),
    }),
    response: z.object({
      items: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Board ID",
              example: "board_01m8rxmftrfzvv1w9eq8gdrwzq",
            }),
            name: z.string().openapi({
              description: "Board name",
              example: "Feature requests",
            }),
            slug: z.string().openapi({
              description: "URL slug of the board, unique in the workspace",
              example: "feature-requests",
            }),
            description: z.string().nullable().openapi({
              description: "Board description shown to customers. Null: none.",
              example: "Ideas for new features",
            }),
            postCount: z.number().nullable().openapi({
              description:
                "Number of posts on the board that the caller may see, merged posts excluded. Null unless counts=true.",
              example: 42,
            }),
            canSubmit: z.boolean().openapi({
              description: "Whether the caller may submit a post to this board",
            }),
            canVote: z.boolean().openapi({
              description: "Whether the caller may vote on this board's posts",
            }),
            canComment: z.boolean().openapi({
              description:
                "Whether the caller may comment on this board's posts; a locked post or an author-only board can still refuse",
            }),
            voteDisplay: z.enum(VOTE_DISPLAYS).openapi({
              description:
                "How vote counts show to customers. count: posts carry voteCount. hidden: the board's posts come without voteCount.",
            }),
            defaultSort: z.enum(DEFAULT_SORTS).nullable().openapi({
              description:
                "The board's post order when the caller names none. Null: no board default.",
            }),
            fields: z.array(publicField).openapi({
              description:
                "The public custom fields that a new post on this board fills in. Internal fields are never listed.",
            }),
          }),
        )
        .openapi({
          description: "The boards that the caller may see, by name",
        }),
    }),
    responseDescription: "Boards that the caller may see, by name",
    handler: async ({ db, caller, query }) => {
      const viewer = await viewerFor(db, audience, caller);
      const boardList = await visibleBoards(db, viewer);
      // Counting scans every visible post, so it runs only on request, as on the teammate route.
      const counts =
        query.counts === "true"
          ? await db
              .select({ boardId: posts.boardId, count: count() })
              .from(posts)
              .where(
                and(
                  postVisible(
                    viewer,
                    boardList.map((b) => b.id),
                  ),
                  isNull(posts.canonicalPostId),
                ),
              )
              .groupBy(posts.boardId)
          : null;
      return {
        items: boardList.map(({ access, voting, ...board }) => ({
          ...board,
          ...voting,
          postCount: counts
            ? (counts.find((c) => c.boardId === board.id)?.count ?? 0)
            : null,
          ...capabilities(viewer, access),
        })),
      };
    },
  });

const statuses = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/portal/statuses",
  operationId: "listQuillsPortalStatuses",
  summary: "List the post statuses",
  description:
    "Lists the workspace's live post statuses: active first, then complete, then closed, each group by position. stage is the public vocabulary that the widget uses. Works without sign-in; a session cookie signs the caller in. 404 while the portal is off; 403 when a private portal does not admit the caller.",
  action: "read",
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post status ID",
            example: "post_status_01m8rxmftrfzvv1w9k18evzkhr",
          }),
          name: z
            .string()
            .openapi({ description: "Status name", example: "In progress" }),
          slug: z.string().openapi({
            description: "Status slug, unique in the workspace",
            example: "in_progress",
          }),
          color: z.string().openapi({
            description: "Status color as a hex code",
            example: "#3b82f6",
          }),
          category: z.string().openapi({
            description:
              "Status group: active (open work), complete (shipped) or closed (declined, for example)",
            example: "active",
          }),
          showOnRoadmap: z.boolean().openapi({
            description:
              "Whether posts in this status show on the public roadmap",
          }),
          stage: z.enum(STAGES).nullable().openapi({
            description:
              "Public stage of the status: shipped for a complete status, planned or in_progress for those slugs, open for other active statuses. Null for a closed status.",
            example: "in_progress",
          }),
        }),
      )
      .openapi({
        description:
          "The post statuses that are not deleted, ordered by category (active, complete, closed), then position",
      }),
  }),
  responseDescription: "Statuses by category, then position",
  handler: async ({ db, caller }) => {
    await viewerFor(db, "portal", caller);
    const rows = await db
      .select({
        id: postStatuses.id,
        name: postStatuses.name,
        slug: postStatuses.slug,
        color: postStatuses.color,
        category: postStatuses.category,
        showOnRoadmap: postStatuses.showOnRoadmap,
      })
      .from(postStatuses)
      .where(isNull(postStatuses.deletedAt))
      .orderBy(
        sql`array_position(array['active','complete','closed'], ${postStatuses.category})`,
        asc(postStatuses.position),
        asc(postStatuses.id),
      );
    return { items: rows.map((row) => ({ ...row, stage: stageOf(row) })) };
  },
});

const tags = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/portal/tags",
  operationId: "listQuillsPortalTags",
  summary: "List the public post tags",
  description:
    "Lists the workspace's live public post tags, sorted by name. Internal tags (not public) are left out. Works without sign-in; a session cookie signs the caller in. 404 while the portal is off; 403 when a private portal does not admit the caller.",
  action: "read",
  response: z.object({
    items: z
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
      .openapi({ description: "The public tags, by name" }),
  }),
  responseDescription: "Public tags by name",
  handler: async ({ db, caller }) => {
    await viewerFor(db, "portal", caller);
    return {
      items: await db
        .select({ id: postTags.id, name: postTags.name, color: postTags.color })
        .from(postTags)
        .where(and(isNull(postTags.deletedAt), eq(postTags.isPublic, true)))
        .orderBy(asc(postTags.name), asc(postTags.id)),
    };
  },
});

export const boardRoutes = (audience: Customer) =>
  apiRouter().openapi(...listBoards(audience));

/** The portal's status and tag lists. */
export const taxonomyRoutes = apiRouter()
  .openapi(...statuses)
  .openapi(...tags);
