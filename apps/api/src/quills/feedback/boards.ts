import { and, asc, count, eq, inArray, isNull, ne } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import type { TypeId } from "@kaneo/ids";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { boardProjects } from "../../database/quills/schema/platform-links";
import { posts } from "../../database/quills/schema/posts";
import { segments } from "../../database/quills/schema/segments";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { unmergeFromBoard } from "./merge";
import { recountMergeTargets } from "./thread-counts";
import { boardVisible, findBoard, loadProjects, notTest } from "./visibility";

const tiers = ["anonymous", "authenticated", "segments", "team"] as const;
const rank = { anonymous: 0, authenticated: 1, segments: 2, team: 3 };
const actions = ["view", "vote", "comment", "submit"] as const;
const tier = z.enum(tiers);
const rule = z.enum(["inherit", "on", "off"]);
const replyPolicy = z.enum(["anyone", "author-only"]).optional();

const tiersNote =
  "`anonymous`: anyone, signed in or not. `authenticated`: signed-in customers. `segments`: signed-in customers in one of the segments listed for this action in `segments`. `team`: teammates only.";
const openNote = "It cannot be more open than `view`.";
const ruleNote =
  "`inherit`: follow the workspace's moderation default. `on`: hold them for review. `off`: publish them without review.";
const segmentNote = (action: string) =>
  `Segment IDs whose signed-in members can ${action} when the \`${action}\` tier is \`segments\`. Required to be non-empty with that tier.`;

const accessShape = <S extends z.ZodType>(segmentIds: S) =>
  z.object({
    view: tier.openapi({
      description: `Who can see the board and its posts. ${tiersNote}`,
    }),
    vote: tier.openapi({
      description: `Who can vote on the board's posts. ${openNote} ${tiersNote}`,
    }),
    comment: tier.openapi({
      description: `Who can comment on the board's posts. ${openNote} ${tiersNote}`,
    }),
    submit: tier.openapi({
      description: `Who can submit new posts to the board. ${openNote} ${tiersNote}`,
    }),
    segments: z
      .object({
        view: segmentIds.openapi({
          description: segmentNote("view"),
          example: ["segment_01jd3k8m2q5r7t9v1w3x5y7z9a"],
        }),
        vote: segmentIds.openapi({ description: segmentNote("vote") }),
        comment: segmentIds.openapi({ description: segmentNote("comment") }),
        submit: segmentIds.openapi({ description: segmentNote("submit") }),
      })
      .openapi({
        description:
          "Per-action segment allowlists, used where the matching tier is `segments`",
      }),
    moderation: z
      .object({
        anonPosts: rule.openapi({
          description: `Review rule for new posts from visitors who are not signed in. ${ruleNote}`,
        }),
        signedPosts: rule.openapi({
          description: `Review rule for new posts from signed-in customers. ${ruleNote}`,
        }),
        comments: rule.openapi({
          description: `Review rule for new comments. ${ruleNote}`,
        }),
      })
      .openapi({
        description:
          "Board overrides of the workspace's rule for holding new posts and comments for review",
      }),
    replyPolicy: replyPolicy.openapi({
      description:
        "Who can reply on the board's threads, on top of the `comment` tier. `anyone`: the comment tier alone decides. `author-only`: only each post's author and the team can reply. Absent means `anyone`.",
    }),
  });

// The source's invariants: no action is more open than view, and a segments tier names a segment.
const accessInput = accessShape(
  z.array(flexibleToTypeIdSchema("segment")).max(50),
).superRefine((access, ctx) => {
  for (const action of actions) {
    if (rank[access[action]] < rank[access.view])
      ctx.addIssue({
        code: "custom",
        path: [action],
        message: `The ${action} tier cannot be more open than view`,
      });
    if (access[action] === "segments" && !access.segments[action].length)
      ctx.addIssue({
        code: "custom",
        path: ["segments", action],
        message: `Pick at least one segment for ${action}`,
      });
  }
});

const board = z.object({
  id: z.string().openapi({
    description: "Board ID",
    example: "board_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  name: z
    .string()
    .openapi({ description: "Board name", example: "Feature requests" }),
  slug: z.string().openapi({
    description: "URL slug of the board, unique in the workspace",
    example: "feature-requests",
  }),
  description: z.string().nullable().openapi({
    description: "Board description, or null when the board has none",
    example: "Ideas and requests for new features",
  }),
  access: accessShape(z.array(z.string())).openapi({
    description:
      "Who can view, vote on, comment on and submit to the board, and the board's review rules",
  }),
  /** RFC 0003 D11: null shows the board to every viewer that its tier admits. */
  visibleSegmentIds: z
    .array(z.string())
    .nullable()
    .openapi({
      description:
        "Segment IDs whose signed-in members can see the board. Null shows the board to every customer that the `view` tier admits.",
      example: ["segment_02k7m9p3r5t8v0w2x4y6z8a1b3"],
    }),
  createdAt: responseTimestamp.openapi({
    description: "When the board was created",
    example: "2026-11-18T14:32:05.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the board was last changed",
    example: "2026-11-20T09:15:42.000Z",
  }),
  postCount: z.number().optional().openapi({
    description:
      "Number of active posts on the board, without deleted, merged and test-customer posts. Present only when the list was requested with `counts=true`.",
    example: 42,
  }),
});
const columns = {
  id: boards.id,
  name: boards.name,
  slug: boards.slug,
  description: boards.description,
  access: boards.access,
  visibleSegmentIds: boards.visibleSegmentIds,
  createdAt: boards.createdAt,
  updatedAt: boards.updatedAt,
};
type Access = Partial<z.output<typeof board>["access"]> | null;
const pick = <T>(schema: z.ZodType<T>, value: unknown, fallback: T) =>
  schema.safeParse(value).data ?? fallback;
const idsOf = (value: unknown) =>
  Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
/**
 * The source's read normalization: rows older than vote, comment and moderation get
 * their defaults. An imported value outside the enums gets the default too, so one
 * old row cannot fail a whole list.
 */
const view = <R extends { access: Access }>(row: R) => {
  const a = row.access ?? {};
  const view = pick(tier, a.view, "team");
  const submit = pick(tier, a.submit, view);
  const reply = pick(replyPolicy, a.replyPolicy, undefined);
  return {
    ...row,
    access: {
      view,
      vote: pick(tier, a.vote, submit),
      comment: pick(tier, a.comment, submit),
      submit,
      segments: {
        view: idsOf(a.segments?.view),
        vote: idsOf(a.segments?.vote),
        comment: idsOf(a.segments?.comment),
        submit: idsOf(a.segments?.submit),
      },
      moderation: {
        anonPosts: pick(rule, a.moderation?.anonPosts, "inherit"),
        signedPosts: pick(rule, a.moderation?.signedPosts, "inherit"),
        comments: pick(rule, a.moderation?.comments, "inherit"),
      },
      ...(reply && { replyPolicy: reply }),
    },
  };
};
const boardParams = z.object({
  boardId: flexibleToTypeIdSchema("board").openapi({
    description: "Board ID",
    example: "board_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const name = z.string().trim().min(1).max(100);
const slug = z
  .string()
  .max(100)
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    "Use lowercase letters, digits and single hyphens",
  );
const description = z.string().trim().max(500);
const slugNote =
  "Lowercase letters, digits and single hyphens, unique in the workspace. A deleted board keeps its slug.";
const errors = {
  404: "Board not found, deleted, or linked only to projects the caller cannot open; or a named segment does not exist",
  409: "Board slug is taken",
};
const readErrors = {
  404: "Board not found, deleted, or linked only to projects the caller cannot open",
  409: "Not returned by this route",
};

/** ASCII slug of a name. Non-Latin names fall back to "board"; the source transliterates them. */
const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/, "") || "board";

const slugTaken = async (
  db: Database,
  value: string,
  except?: TypeId<"board">,
) =>
  (
    await db
      .select({ id: boards.id })
      .from(boards)
      .where(and(eq(boards.slug, value), except && ne(boards.id, except)))
      .limit(1)
  ).length > 0;

/** A slug taken between the check and the write is the declared 409, not a 500. */
const slugConflict = (error: unknown): never => {
  const failure = error as { code?: string; cause?: { code?: string } };
  if ((failure.cause?.code ?? failure.code) === "23505")
    throw new HTTPException(409, { message: "Board slug is taken" });
  throw error;
};

/** The base slug, or the first free `base-n`. Soft-deleted boards keep their slugs. */
async function freeSlug(db: Database, base: string) {
  for (let n = 0; n < 50; n++) {
    const candidate = n ? `${base.slice(0, 95).replace(/-+$/, "")}-${n}` : base;
    if (!(await slugTaken(db, candidate))) return candidate;
  }
  throw new HTTPException(409, { message: "Board slug is taken" });
}

/** Every segment of an access matrix and of the board's visible segments exists in this workspace. */
async function checkSegments(
  db: Database,
  access?: z.output<typeof accessInput>,
  visible: readonly TypeId<"segment">[] = [],
) {
  const ids = [
    ...new Set([
      ...actions.flatMap((action) => access?.segments[action] ?? []),
      ...visible,
    ]),
  ];
  if (!ids.length) return;
  const found = await db
    .select({ id: segments.id })
    .from(segments)
    .where(and(inArray(segments.id, ids), isNull(segments.deletedAt)));
  if (found.length !== ids.length)
    throw new HTTPException(404, { message: "Segment not found" });
}

const listBoards = defineQuillsRoute({
  method: "get",
  path: "/boards",
  operationId: "listQuillsBoards",
  summary: "List the visible feedback boards",
  description:
    "Lists the workspace's feedback boards that the caller can see, sorted by name. Deleted boards are left out, and a board linked to projects is listed only when the caller can open at least one of them; a board without project links is visible to every teammate. With `counts=true`, each board has `postCount`: its active posts, without deleted, merged and test-customer posts. Uses offset paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    counts: z.enum(["true", "false"]).default("false").openapi({
      description:
        "`true` adds `postCount` to each board. `false` (the default) leaves it out.",
    }),
    offset: pagingNumber(0, 1000000, 0).openapi({
      description: "Number of boards to skip before the page starts",
      example: 0,
    }),
    limit: pagingNumber(1, 100, 100).openapi({
      description: "Maximum number of boards to return",
      example: 100,
    }),
  }),
  response: z.object({
    items: z
      .array(board)
      .openapi({ description: "Boards on this page, sorted by name" }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset to request the next page with, or null on the last page",
      example: 100,
    }),
  }),
  responseDescription: "One page of boards",
  errors: { 404: "Workspace not found", 409: "Not returned by this route" },
  load: loadProjects,
  handler: async ({ db, query, loaded: projects }) => {
    const rows = await db
      .select(columns)
      .from(boards)
      .where(boardVisible(projects))
      .orderBy(asc(boards.name), asc(boards.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    const page = rows.slice(0, query.limit);
    const counts =
      query.counts === "true" && page.length
        ? await db
            .select({ boardId: posts.boardId, count: count() })
            .from(posts)
            .where(
              and(
                inArray(
                  posts.boardId,
                  page.map((row) => row.id),
                ),
                isNull(posts.deletedAt),
                isNull(posts.canonicalPostId),
                notTest(posts.principalId),
              ),
            )
            .groupBy(posts.boardId)
        : undefined;
    return {
      items: page.map((row) => ({
        ...view(row),
        postCount:
          counts && (counts.find((c) => c.boardId === row.id)?.count ?? 0),
      })),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

const getBoard = defineQuillsRoute({
  method: "get",
  path: "/boards/{boardId}",
  operationId: "getQuillsBoard",
  summary: "Get a feedback board",
  description:
    "Gets one feedback board with its access settings and visible segments. A deleted board, or one linked only to projects the caller cannot open, answers 404. Requires the `quills:read` permission.",
  action: "read",
  params: boardParams,
  response: board,
  responseDescription: "The board",
  errors: readErrors,
  load: loadProjects,
  handler: async ({ db, params, loaded: projects }) => {
    await findBoard(db, params.boardId, projects);
    const [row] = await db
      .select(columns)
      .from(boards)
      .where(eq(boards.id, params.boardId));
    return view(row!);
  },
});

const createBoard = defineQuillsRoute({
  method: "post",
  path: "/boards",
  operationId: "createQuillsBoard",
  summary: "Create a feedback board",
  description:
    "Creates a feedback board. Without a slug, the board gets a free slug made from its name: the name's slug, else that slug with `-1`, `-2` and so on (a name without Latin letters or digits gives `board`). Without `access`, anyone can view, vote, comment and submit, and review follows the workspace default. Every segment that `access` names must exist in the workspace. Records a `board.created` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    name: name.openapi({
      description: "Board name. Leading and trailing spaces are removed.",
      example: "Feature requests",
    }),
    slug: slug.optional().openapi({
      description: `URL slug of the board. ${slugNote} Omit it to derive a free slug from the name.`,
      example: "feature-requests",
    }),
    description: description.optional().openapi({
      description: "Board description. An empty string stores none.",
      example: "Ideas and requests for new features",
    }),
    access: accessInput.optional().openapi({
      description:
        "Who can view, vote on, comment on and submit to the board, and its review rules. Omit it for the default: every action open to anyone, review rules inherited.",
    }),
  }),
  response: board,
  responseDescription: "The created board",
  errors: {
    404: "A segment named in `access` does not exist",
    409: "Board slug is taken, or no free slug was found for the name",
  },
  event: (_input, result) => ({
    type: "board.created",
    entityType: "board",
    entityId: result.id,
    payload: { slug: result.slug },
  }),
  handler: async ({ db, body }) => {
    await checkSegments(db, body.access);
    // The unique (workspace, slug) key turns a taken slug into no row, then 409.
    const [row] = await db
      .insert(boards)
      .values({
        name: body.name,
        slug: body.slug ?? (await freeSlug(db, slugify(body.name))),
        description: body.description || null,
        ...(body.access && { access: body.access }),
      })
      .onConflictDoNothing()
      .returning(columns);
    if (!row) throw new HTTPException(409, { message: "Board slug is taken" });
    return view(row);
  },
});

const updateBoard = defineQuillsRoute({
  method: "patch",
  path: "/boards/{boardId}",
  operationId: "updateQuillsBoard",
  summary: "Update a feedback board, including its access settings",
  description:
    "Changes the fields that the body names; at least one is required. A new name without a slug also moves the slug to the new name's slug when that slug is free; otherwise the slug stays. `access` replaces the whole access matrix. Every segment that `access` or `visibleSegmentIds` names must exist in the workspace. Records a `board.updated` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params: boardParams,
  body: z
    .object({
      name: name.optional().openapi({
        description: "New board name. Leading and trailing spaces are removed.",
        example: "Feature requests",
      }),
      slug: slug.optional().openapi({
        description: `New URL slug of the board. ${slugNote}`,
        example: "feature-requests",
      }),
      description: description.nullable().optional().openapi({
        description:
          "New board description. Null or an empty string removes it.",
        example: "Ideas and requests for new features",
      }),
      access: accessInput.optional().openapi({
        description:
          "The full new access matrix: who can view, vote on, comment on and submit to the board, and its review rules",
      }),
      visibleSegmentIds: z
        .array(flexibleToTypeIdSchema("segment"))
        .max(50)
        .nullable()
        .optional()
        .describe(
          "Show the board only to signed-in customers in one of these segments. Null or an empty list shows it to every customer that the view tier admits.",
        ),
    })
    .refine((fields) => Object.values(fields).some((v) => v !== undefined), {
      message: "Provide at least one field",
    }),
  response: board,
  responseDescription: "The updated board",
  errors,
  event: ({ params }, result) => ({
    type: "board.updated",
    entityType: "board",
    entityId: params.boardId,
    payload: { slug: result.slug },
  }),
  load: loadProjects,
  handler: async ({ db, params, body, loaded: projects }) => {
    const current = await findBoard(db, params.boardId, projects);
    await checkSegments(db, body.access, body.visibleSegmentIds ?? []);
    let nextSlug: string | undefined;
    if (body.slug !== undefined && body.slug !== current.slug) {
      if (await slugTaken(db, body.slug, current.id))
        throw new HTTPException(409, { message: "Board slug is taken" });
      nextSlug = body.slug;
    } else if (body.slug === undefined && body.name !== undefined) {
      const derived = slugify(body.name);
      if (
        derived !== current.slug &&
        !(await slugTaken(db, derived, current.id))
      )
        nextSlug = derived;
    }
    const [row] = await db
      .update(boards)
      .set({
        name: body.name,
        slug: nextSlug,
        description:
          body.description === undefined ? undefined : body.description || null,
        access: body.access,
        visibleSegmentIds:
          body.visibleSegmentIds === undefined
            ? undefined
            : body.visibleSegmentIds?.length
              ? [...new Set(body.visibleSegmentIds)]
              : null,
        updatedAt: new Date(),
      })
      .where(eq(boards.id, current.id))
      .returning(columns)
      .catch(slugConflict);
    return view(row!);
  },
});

const deleteBoard = defineQuillsRoute({
  method: "delete",
  path: "/boards/{boardId}",
  operationId: "deleteQuillsBoard",
  summary: "Delete a feedback board",
  description:
    "Soft-deletes a feedback board. Its posts leave every list. Its project links are removed, because no route can read or unlink a deleted board. Every live post merged into a post on the board is unmerged, so it can be voted on and merged again. `unmerged` and the events name only the posts that the caller can see. Records a `board.deleted` event and one `post.unmerged` event per unmerged post. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params: boardParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted board",
      example: "board_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    deletedAt: responseTimestamp.openapi({
      description: "When the board was deleted",
      example: "2026-11-21T16:04:11.000Z",
    }),
    unmerged: z
      .array(
        z.object({
          postId: z.string().openapi({
            description: "ID of the post that was unmerged",
            example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
          }),
          canonicalPostId: z.string().openapi({
            description:
              "ID of the post on the deleted board that it was merged into",
            example: "post_04n9p1r5t7w0x2y4z6a8b0c3d5",
          }),
        }),
      )
      .openapi({
        description:
          "Live posts that were merged into a post on this board and are now separate again. Only posts that the caller can see.",
      }),
  }),
  responseDescription: "The deleted board and the posts it unmerged",
  errors: readErrors,
  event: ({ params }, result) => [
    { type: "board.deleted", entityType: "board", entityId: params.boardId },
    ...result.unmerged.map(({ postId, canonicalPostId }) => ({
      type: "post.unmerged" as const,
      entityType: "post" as const,
      entityId: postId,
      payload: { canonicalPostId },
    })),
  ],
  load: loadProjects,
  handler: async ({ db, actor, params, loaded: projects }) => {
    await findBoard(db, params.boardId, projects);
    const [row] = await db
      .update(boards)
      .set({ deletedAt: new Date() })
      .where(and(eq(boards.id, params.boardId), isNull(boards.deletedAt)))
      .returning({ id: boards.id, deletedAt: boards.deletedAt });
    if (!row) throw new HTTPException(404, { message: "Board not found" });
    await db.delete(boardProjects).where(eq(boardProjects.boardId, row.id));
    const unmerged = await unmergeFromBoard(db, actor, row.id, projects);
    // Merged posts on a deleted board no longer count on their canonical posts.
    await recountMergeTargets(db, eq(posts.boardId, row.id));
    return { id: row.id, deletedAt: row.deletedAt!, unmerged };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listBoards)
  .openapi(...getBoard)
  .openapi(...createBoard)
  .openapi(...updateBoard)
  .openapi(...deleteBoard);
