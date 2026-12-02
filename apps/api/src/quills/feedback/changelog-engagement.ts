import { and, desc, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { changelogEntries } from "../../database/quills/schema/changelog";
import {
  changelogReactions,
  changelogReads,
} from "../../database/quills/schema/changelog-engagement";
import { defineQuillsRoute } from "../framework/define-route";
import { page, pageQuery } from "./schemas";
import { notTest } from "./visibility";

// Teammate view of changelog engagement (RFC 0003, feature 15): reactions and readers per
// published entry. Counts leave out test customers. Readers are the people whose read mark
// is at or after the entry's publish time.

const list = defineQuillsRoute({
  method: "get",
  path: "/changelog-engagement",
  operationId: "listQuillsChangelogEngagement",
  summary: "List published changelog entries with reaction and read counts",
  description:
    "Lists published changelog entries with how many customers read them and their emoji reaction counts, newest publish time first, with offset paging (at most 50 entries per page). Drafts, scheduled and deleted entries are left out, and test customers are not counted. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    offset: pageQuery.offset,
    limit: z.coerce.number().int().min(1).max(50).default(20).openapi({
      description: "Maximum number of entries to return",
      example: 20,
    }),
  }),
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Changelog entry ID",
            example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          title: z.string().openapi({
            description: "Entry title",
            example: "Faster board filters",
          }),
          publishedAt: responseTimestamp.openapi({
            description: "When the entry was published, in ISO 8601 UTC",
            example: "2026-11-19T09:10:00.000Z",
          }),
          readCount: z.number().openapi({
            description:
              "Customers whose changelog read mark is at or after the entry's publish time, that is, who opened the changelog after it was published",
            example: 214,
          }),
          reactions: z
            .array(
              z.object({
                emoji: z.string().openapi({
                  description: "Reaction emoji",
                  example: "🎉",
                }),
                count: z.number().openapi({
                  description: "Customers who reacted with this emoji",
                  example: 18,
                }),
              }),
            )
            .openapi({
              description:
                "Reaction counts per emoji, sorted by emoji. Emojis nobody used are left out.",
            }),
        }),
      )
      .openapi({ description: "One page of published entries, newest first" }),
    nextOffset: z.number().nullable().openapi({
      description: "`offset` value for the next page. Null on the last page.",
      example: 20,
    }),
  }),
  responseDescription: "One page of entries with their engagement",
  handler: async ({ db, query }) => {
    const rows = await db
      .select({
        id: changelogEntries.id,
        title: changelogEntries.title,
        publishedAt: sql<Date>`${changelogEntries.publishedAt}`.mapWith(
          changelogEntries.publishedAt,
        ),
        // ponytail: one scan of changelog_reads per entry on the page; add an index on
        // (workspace_id, last_read_at) through a migration when workspaces have many readers.
        readCount: sql<number>`(select count(*)::int from ${changelogReads} where ${changelogReads.lastReadAt} >= ${changelogEntries.publishedAt} and ${notTest(changelogReads.principalId)})`,
      })
      .from(changelogEntries)
      .where(
        and(
          isNull(changelogEntries.deletedAt),
          isNotNull(changelogEntries.publishedAt),
          lte(changelogEntries.publishedAt, sql`now()`),
        ),
      )
      .orderBy(desc(changelogEntries.publishedAt), desc(changelogEntries.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    const result = page(rows, query);
    const ids = result.items.map((row) => row.id);
    const reactions = ids.length
      ? await db
          .select({
            entryId: changelogReactions.changelogEntryId,
            emoji: changelogReactions.emoji,
            count: sql<number>`count(*)::int`,
          })
          .from(changelogReactions)
          .where(
            and(
              inArray(changelogReactions.changelogEntryId, ids),
              notTest(changelogReactions.principalId),
            ),
          )
          .groupBy(
            changelogReactions.changelogEntryId,
            changelogReactions.emoji,
          )
          .orderBy(changelogReactions.emoji)
      : [];
    return {
      items: result.items.map((row) => ({
        ...row,
        reactions: reactions
          .filter((reaction) => reaction.entryId === row.id)
          .map(({ emoji, count }) => ({ emoji, count })),
      })),
      nextOffset: result.nextOffset,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...list,
);
