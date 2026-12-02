import { and, asc, inArray, sql } from "drizzle-orm";
import type { ChangelogId } from "@kaneo/ids";
import { changelogReactions } from "../../../database/quills/schema/changelog-engagement";
import type { Database } from "../../framework/define-route";
import { notTest } from "../../feedback/visibility";
import type { Viewer } from "./viewer";

/** Reaction counts per entry without test customers, and whether the caller reacted. */
export async function reactionsFor(
  db: Database,
  viewer: Viewer,
  ids: ChangelogId[],
) {
  if (!ids.length) return [];
  return db
    .select({
      entryId: changelogReactions.changelogEntryId,
      emoji: changelogReactions.emoji,
      count: sql<number>`count(*)::int`,
      reacted: viewer.principalId
        ? sql<boolean>`bool_or(${changelogReactions.principalId} = ${sql.param(viewer.principalId, changelogReactions.principalId)})`
        : sql<boolean>`false`,
    })
    .from(changelogReactions)
    .where(
      and(
        inArray(changelogReactions.changelogEntryId, ids),
        notTest(changelogReactions.principalId),
      ),
    )
    .groupBy(changelogReactions.changelogEntryId, changelogReactions.emoji)
    .orderBy(asc(changelogReactions.emoji));
}

export const reactionList = (
  counts: Awaited<ReturnType<typeof reactionsFor>>,
  id: string,
) =>
  counts
    .filter((row) => row.entryId === id)
    .map(({ emoji, count, reacted }) => ({ emoji, count, reacted }));
