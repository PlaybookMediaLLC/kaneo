import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  sql,
  type SQL,
} from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import type { IdPrefix, TypeId } from "@kaneo/ids";
import { z } from "../../openapi";
import { postTags } from "../../database/quills/schema/boards";
import {
  posts,
  postTagAssignments,
  postVotes,
} from "../../database/quills/schema/posts";
import type { Database } from "../framework/define-route";
import { boardVisible, notTest } from "./visibility";
import { postSearch } from "./post-search";

/** How long a deleted post stays restorable and listed with showDeleted. */
export const RESTORE_MS = 30 * 24 * 60 * 60 * 1000;

export const idList = <P extends IdPrefix>(prefix: P) =>
  z
    .string()
    .max(2000)
    .transform((value) => value.split(",").filter(Boolean))
    .pipe(z.array(flexibleToTypeIdSchema(prefix)).max(50))
    .openapi({ type: "string", description: "Comma-separated IDs, at most 50" })
    .optional();
const day = z
  .union([z.iso.date(), z.iso.datetime({ offset: true }).max(64)])
  .refine((value) => !value.startsWith("0000"), "Year 0 is not a date")
  .optional();
/** A date-only `to` bound covers the whole day, as in the source. */
const toDate = (value: string, endOfDay = false) =>
  new Date(endOfDay && value.length === 10 ? `${value}T23:59:59.999Z` : value);

/** The source's inbox filters, shared by the list and the facet counts. */
export const filters = z.object({
  boardIds: idList("board").openapi({
    description:
      "Only posts on these boards: comma-separated board IDs, at most 50",
    example:
      "board_01jd3k9p4s6v8x0z2b4d6f8h0j,board_01jd3kh7r9t1w3y5a7c9e1g3j5",
  }),
  statusIds: idList("post_status").openapi({
    description:
      "Only posts with one of these statuses: comma-separated status IDs, at most 50",
    example: "post_status_01jd3kb2c4e6g8j0m2p4r6t8v0",
  }),
  tagIds: idList("post_tag").openapi({
    description:
      "Only posts with at least one of these active tags: comma-separated tag IDs, at most 50",
    example: "post_tag_01jd3kg4p6r8t0w2y4a6c8e0g2",
  }),
  owner: z
    .union([z.literal("none"), flexibleToTypeIdSchema("principal")])
    .optional()
    .openapi({
      description:
        "Only posts owned by this teammate principal ID, or `none` for unassigned posts",
      example: "none",
    }),
  search: z.string().trim().min(1).max(200).optional().openapi({
    description:
      'Text search over post titles and bodies, 1 to 200 characters. Supports web search syntax: "quoted phrases", -word to exclude and OR. Plain words also match word prefixes and close spellings in titles.',
    example: "csv export",
  }),
  dateFrom: day.openapi({
    description:
      "Only posts created at or after this date (YYYY-MM-DD, from 00:00 UTC) or ISO 8601 date-time",
    example: "2026-11-01",
  }),
  dateTo: day.openapi({
    description:
      "Only posts created at or before this date or ISO 8601 date-time. A date-only value covers the whole day in UTC.",
    example: "2026-11-30",
  }),
  showDeleted: z.enum(["true", "false"]).default("false").openapi({
    description:
      "`true`: list only posts deleted in the last 30 days, which can still be restored. `false`: list only posts that are not deleted. Default `false`.",
  }),
});
type Filters = z.output<typeof filters>;
export type Facet = "board" | "status" | "tags" | "deleted";

export const restorable = () =>
  and(
    isNotNull(posts.deletedAt),
    gte(posts.deletedAt, new Date(Date.now() - RESTORE_MS)),
  );

/** The visible posts that match the filters. Each facet count leaves out its own filter. */
export function filterConditions(
  db: Database,
  f: Filters,
  projects: string[],
  omit?: Facet,
) {
  return and(
    omit === "deleted"
      ? undefined
      : f.showDeleted === "true"
        ? restorable()
        : isNull(posts.deletedAt),
    isNull(posts.canonicalPostId),
    notTest(posts.principalId),
    boardVisible(projects),
    omit !== "board" && f.boardIds?.length
      ? inArray(posts.boardId, f.boardIds)
      : undefined,
    omit !== "status" && f.statusIds?.length
      ? inArray(posts.statusId, f.statusIds)
      : undefined,
    omit !== "tags" && f.tagIds?.length
      ? inArray(
          posts.id,
          db
            .select({ id: postTagAssignments.postId })
            .from(postTagAssignments)
            .innerJoin(postTags, eq(postTags.id, postTagAssignments.tagId))
            .where(
              and(
                inArray(postTagAssignments.tagId, f.tagIds),
                isNull(postTags.deletedAt),
              ),
            ),
        )
      : undefined,
    f.owner === "none"
      ? isNull(posts.ownerPrincipalId)
      : f.owner
        ? eq(posts.ownerPrincipalId, f.owner)
        : undefined,
    f.search ? postSearch(f.search) : undefined,
    f.dateFrom ? gte(posts.createdAt, toDate(f.dateFrom)) : undefined,
    f.dateTo ? lte(posts.createdAt, toDate(f.dateTo, true)) : undefined,
  );
}

/** The RICE score of a `posts` row, or -1 when an input is missing. Every input is checked by the table. */
const rice = (row: SQL) =>
  sql`coalesce(${row}.score_reach::float8 * ${row}.score_impact * ${row}.score_confidence / 100 / ${row}.score_effort, -1)`;

/**
 * The people who voted in the last 7 days on a `posts` row and on the posts merged into it. As
 * voteCount does, it counts a person once and leaves out test customers. The
 * post_votes_workspace_post_created_idx index keeps each count to the recent votes.
 */
const recentVotes = (row: SQL) =>
  sql`(select count(distinct recent_vote.principal_id)::int from ${postVotes} recent_vote where recent_vote.workspace_id = ${row}.workspace_id and recent_vote.created_at > now() - interval '7 days' and ${notTest(sql`recent_vote.principal_id`)} and recent_vote.post_id in (select merged.id from ${posts} merged where merged.workspace_id = ${row}.workspace_id and (merged.id = ${row}.id or (merged.canonical_post_id = ${row}.id and merged.deleted_at is null))))`;

export const sorts = {
  newest: {
    order: [desc(posts.createdAt), desc(posts.id)],
    key: sql`(${posts.createdAt}, ${posts.id}) <`,
    cursor: sql`cursor_post.created_at, cursor_post.id`,
  },
  oldest: {
    order: [asc(posts.createdAt), asc(posts.id)],
    key: sql`(${posts.createdAt}, ${posts.id}) >`,
    cursor: sql`cursor_post.created_at, cursor_post.id`,
  },
  votes: {
    order: [desc(posts.voteCount), desc(posts.createdAt), desc(posts.id)],
    key: sql`(${posts.voteCount}, ${posts.createdAt}, ${posts.id}) <`,
    cursor: sql`cursor_post.vote_count, cursor_post.created_at, cursor_post.id`,
  },
  // RFC 0003, D5: reach × impact × confidence% ÷ effort. A post without all four inputs comes last.
  rice: {
    order: [desc(rice(sql`${posts}`)), desc(posts.createdAt), desc(posts.id)],
    key: sql`(${rice(sql`${posts}`)}, ${posts.createdAt}, ${posts.id}) <`,
    cursor: sql`${rice(sql`cursor_post`)}, cursor_post.created_at, cursor_post.id`,
  },
  // D3 of the Requests parity plan: the most votes in the last 7 days, then the most votes.
  trending: {
    order: [
      desc(recentVotes(sql`${posts}`)),
      desc(posts.voteCount),
      desc(posts.id),
    ],
    key: sql`(${recentVotes(sql`${posts}`)}, ${posts.voteCount}, ${posts.id}) <`,
    cursor: sql`${recentVotes(sql`cursor_post`)}, cursor_post.vote_count, cursor_post.id`,
  },
  // The posts that changed least recently first.
  stale: {
    order: [asc(posts.updatedAt), asc(posts.id)],
    key: sql`(${posts.updatedAt}, ${posts.id}) >`,
    cursor: sql`cursor_post.updated_at, cursor_post.id`,
  },
};
export type Sort = (typeof sorts)[keyof typeof sorts];

/**
 * A shuffled order that stays the same for one seed (RFC 0003, D6). The caller makes the seed
 * from the viewer and the day, so a viewer pages through one order and sees a new one tomorrow.
 */
export function randomSort(seed: string): Sort {
  const rank = (id: SQL) => sql`md5(${seed} || ${id}::text)`;
  return {
    order: [asc(rank(sql`${posts.id}`)), asc(posts.id)],
    key: sql`(${rank(sql`${posts.id}`)}, ${posts.id}) >`,
    cursor: sql`${rank(sql`cursor_post.id`)}, cursor_post.id`,
  };
}

/**
 * Rows after the cursor post. Its values are read in SQL, so timestamps keep microseconds.
 * The caller checks first that the cursor post is visible.
 */
export const afterCursor = (
  cursor: TypeId<"post">,
  sort: keyof typeof sorts | Sort,
): SQL => {
  const by = typeof sort === "string" ? sorts[sort] : sort;
  return sql`${by.key} (select ${by.cursor} from ${posts} cursor_post where cursor_post.id = ${sql.param(cursor, posts.id)})`;
};
