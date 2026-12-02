import { and, eq, inArray, isNull, type SQL } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { boards, postTags } from "../../database/quills/schema/boards";
import { posts, postTagAssignments } from "../../database/quills/schema/posts";
import type { Database } from "../framework/define-route";
import { fieldValueItem, teamItems } from "./custom-fields";

export const postSchema = z.object({
  id: z.string().openapi({
    description: "Post ID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  boardId: z.string().openapi({
    description: "ID of the board the post belongs to",
    example: "board_01jd3k9p4s6v8x0z2b4d6f8h0j",
  }),
  title: z.string().openapi({
    description: "Post title",
    example: "Export reports to CSV",
  }),
  content: z.string().openapi({
    description: "Post body text",
    example: "We need to share weekly numbers with finance in a spreadsheet.",
  }),
  statusId: z.string().nullable().openapi({
    description: "ID of the post's status; null when the post has no status",
    example: "post_status_01jd3kb2c4e6g8j0m2p4r6t8v0",
  }),
  principalId: z.string().openapi({
    description:
      "Principal ID of the author: the customer or teammate the post is attributed to",
    example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
  }),
  authorName: z.string().nullable().openapi({
    description: "Display name of the author; null when the author has none",
    example: "Ada Park",
  }),
  authorAvatarUrl: z.string().nullable().openapi({
    description:
      "Avatar image URL of the author; null when the author has none",
    example: "https://example.com/avatars/ada.png",
  }),
  ownerPrincipalId: z.string().nullable().openapi({
    description:
      "Principal ID of the teammate who owns the post; null when unassigned",
    example: "principal_01jd3kd8j0m2p4r6t8w0y2a4c6",
  }),
  voteCount: z.number().openapi({
    description: "Number of votes on the post",
    example: 42,
  }),
  commentCount: z.number().openapi({
    description: "Number of comments on the post",
    example: 7,
  }),
  pinnedCommentId: z.string().nullable().openapi({
    description:
      "ID of the comment pinned as the official response; null when none is pinned",
    example: "post_comment_01jd3kf1m3p5r7t9w1y3a5c7e9",
  }),
  isCommentsLocked: z.boolean().openapi({
    description:
      "Whether the thread is locked: customers cannot comment, teammates still can",
  }),
  isHidden: z.boolean().openapi({
    description: "Hidden from the board: only the author and the team see it",
  }),
  moderationState: z.string().openapi({
    description:
      "Moderation state. `published`: live on its board. `pending`: waits for review; a rejected post stays `pending` and gets `deletedAt`. `archived`: hidden from the board, so only the team sees it. `spam`, `closed`, `deleted`: other stored states, for example from an import.",
    example: "published",
  }),
  canonicalPostId: z.string().nullable().openapi({
    description:
      "ID of the post this post was merged into; null when the post is not merged",
    example: null,
  }),
  eta: nullableResponseTimestamp.openapi({
    description:
      "Target ship date, shown at month granularity on time-based roadmaps; null when not set",
    example: "2027-03-01T00:00:00.000Z",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the post was created",
    example: "2026-11-18T14:32:05.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the post was last changed",
    example: "2026-11-20T09:15:42.000Z",
  }),
  deletedAt: nullableResponseTimestamp.openapi({
    description:
      "When the post was deleted; null for a post that is not deleted",
    example: null,
  }),
  tags: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "Tag ID",
          example: "post_tag_01jd3kg4p6r8t0w2y4a6c8e0g2",
        }),
        name: z
          .string()
          .openapi({ description: "Tag name", example: "Reporting" }),
        color: z.string().openapi({
          description: "Tag color as a `#RRGGBB` hex code",
          example: "#3b82f6",
        }),
      }),
    )
    .openapi({
      description:
        "Active tags on the post, sorted by name; deleted tags are left out",
    }),
  customFields: z.array(fieldValueItem).openapi({
    description:
      "The post's values of its board's custom fields, internal fields included, in the board's order",
  }),
  score: z
    .object({
      reach: z.number().nullable().openapi({
        description:
          "RICE reach: people or events in a period, 0 or more; null when not set",
        example: 500,
      }),
      impact: z.number().nullable().openapi({
        description:
          "RICE impact: 0.25 minimal, 0.5 low, 1 medium, 2 high, 3 massive; null when not set",
        example: 2,
      }),
      confidence: z.number().nullable().openapi({
        description:
          "RICE confidence as a percentage, 0 to 100; null when not set",
        example: 80,
      }),
      effort: z.number().nullable().openapi({
        description:
          "RICE effort in person-weeks, above 0 and at most 10000; null when not set",
        example: 4,
      }),
      rice: z.number().nullable().openapi({
        description:
          "reach × impact × confidence ÷ 100 ÷ effort. Null when an input is missing.",
        example: 200,
      }),
    })
    .openapi({
      description: "RICE scoring inputs and the computed RICE score",
    }),
  factorValues: z
    .array(
      z.object({
        factorId: z.string().openapi({
          description:
            "ID of the team's scoring factor: 1 to 16 lowercase letters or digits",
          example: "a1b2c3d4e5f6",
        }),
        value: z.number().openapi({
          description: "Stored value for the factor, 0 to 10",
          example: 7,
        }),
      }),
    )
    .openapi({
      description:
        "The post's stored values (0 to 10) by scoring factor ID. Only the team's current factors count toward the score.",
    }),
});

type Score = {
  reach: number | null;
  impact: number | null;
  confidence: number | null;
  effort: number | null;
};

/** The RICE score (RFC 0003, D5), or null when an input is missing. The table keeps effort above 0. */
export const riceOf = (s: Score) =>
  s.reach === null ||
  s.impact === null ||
  s.confidence === null ||
  s.effort === null
    ? null
    : (s.reach * s.impact * s.confidence) / 100 / s.effort;

const fields = {
  id: posts.id,
  boardId: posts.boardId,
  title: posts.title,
  content: posts.content,
  statusId: posts.statusId,
  principalId: posts.principalId,
  authorName: principal.displayName,
  authorAvatarUrl: principal.avatarUrl,
  ownerPrincipalId: posts.ownerPrincipalId,
  voteCount: posts.voteCount,
  commentCount: posts.commentCount,
  pinnedCommentId: posts.pinnedCommentId,
  isCommentsLocked: posts.isCommentsLocked,
  isHidden: posts.isHidden,
  moderationState: posts.moderationState,
  canonicalPostId: posts.canonicalPostId,
  eta: posts.eta,
  createdAt: posts.createdAt,
  updatedAt: posts.updatedAt,
  deletedAt: posts.deletedAt,
  customFieldValues: posts.customFieldValues,
  boardSettings: boards.settings,
  score: {
    reach: posts.scoreReach,
    impact: posts.scoreImpact,
    confidence: posts.scoreConfidence,
    effort: posts.scoreEffort,
  },
  factorValues: posts.scoreValues,
};

/** Posts joined to their board and author. The caller adds filters, order and limit. */
export const selectPosts = (db: Database, where: SQL | undefined) =>
  db
    .select(fields)
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .leftJoin(principal, eq(principal.id, posts.principalId))
    .where(where)
    .$dynamic();

type Row = Awaited<
  ReturnType<ReturnType<typeof selectPosts>["execute"]>
>[number];

/** Adds the active tags of each post, with one query for the page. */
export async function withTags(db: Database, rows: Row[]) {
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
          ),
        )
        .orderBy(postTags.name)
    : [];
  return rows.map(({ customFieldValues, boardSettings, ...row }) => ({
    ...row,
    customFields: teamItems(boardSettings, customFieldValues),
    score: { ...row.score, rice: riceOf(row.score) },
    // An imported row may hold other JSON: only numbers are values.
    factorValues: Object.entries(row.factorValues ?? {}).flatMap(
      ([factorId, value]) =>
        typeof value === "number" ? [{ factorId, value }] : [],
    ),
    tags: tags
      .filter((tag) => tag.postId === row.id)
      .map(({ id, name, color }) => ({ id, name, color })),
  }));
}

/** One post in the response shape. The caller has already checked access. */
export async function loadPost(db: Database, id: TypeId<"post">) {
  const [post] = await withTags(
    db,
    await selectPosts(db, eq(posts.id, id)).limit(1),
  );
  return post!;
}
