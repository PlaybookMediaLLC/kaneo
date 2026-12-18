import { and, asc, desc, eq, gt, sql, type SQL } from "drizzle-orm";
import type { ChangelogId, PrincipalId } from "@kaneo/ids";
import { changelogEntries } from "../../../database/quills/schema/changelog";
import {
  changelogCategories,
  changelogEntryCategories,
} from "../../../database/quills/schema/changelog-categories";
import {
  changelogReads,
  changelogScopeReads,
} from "../../../database/quills/schema/changelog-engagement";
import type { Database } from "../../framework/define-route";
import { widgetAnnouncementSettings } from "../../feedback/changelog-settings";
import { entryVisible, readMark } from "./changelog";
import { httpUrl, type Viewer } from "./viewer";

/** Plain-text summary for the launcher's release card (<= 180 chars). */
function excerptOf(markdown: string): string | null {
  const plain = markdown
    .slice(0, 4000)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return null;
  return plain.length > 180 ? `${plain.slice(0, 179).trimEnd()}…` : plain;
}

async function primaryCategoryOf(db: Database, entryId: ChangelogId) {
  const [row] = await db
    .select({
      name: changelogCategories.name,
      color: changelogCategories.color,
    })
    .from(changelogEntryCategories)
    .innerJoin(
      changelogCategories,
      eq(changelogCategories.id, changelogEntryCategories.categoryId),
    )
    .where(eq(changelogEntryCategories.changelogEntryId, entryId))
    .orderBy(asc(changelogCategories.position), asc(changelogCategories.id))
    .limit(1);
  return row ?? null;
}

const announcedMarkOf = (me: PrincipalId, scopeKey: string | null) =>
  scopeKey
    ? sql`coalesce((select ${changelogScopeReads.announcedAt} from ${changelogScopeReads} where ${changelogScopeReads.principalId} = ${sql.param(me, changelogScopeReads.principalId)} and ${changelogScopeReads.scopeKey} = ${scopeKey}), '-infinity'::timestamptz)`
    : sql`coalesce((select ${changelogReads.announcedAt} from ${changelogReads} where ${changelogReads.principalId} = ${sql.param(me, changelogReads.principalId)}), '-infinity'::timestamptz)`;

const formatAnnounce = (
  row: {
    id: ChangelogId;
    title: string;
    content: string;
    featuredImageUrl: string | null;
  },
  category: { name: string; color: string } | null,
) => ({
  id: row.id,
  title: row.title,
  excerpt: excerptOf(row.content),
  featuredImageUrl: httpUrl(row.featuredImageUrl),
  category,
});

/** Loads unread changelog count and the newest unannounced entry for a scoped viewer. */
export async function loadChangelogUnread(
  db: Database,
  viewer: Viewer,
  me: PrincipalId,
  scope: { scopeKey: string | null; where: SQL | undefined },
  unreadCap: number,
) {
  const mark = readMark(me, scope.scopeKey);
  const announcedMark = announcedMarkOf(me, scope.scopeKey);
  const unread = db
    .select({ id: changelogEntries.id })
    .from(changelogEntries)
    .where(
      and(
        entryVisible(viewer),
        scope.where,
        gt(changelogEntries.publishedAt, mark),
      ),
    )
    .limit(unreadCap)
    .as("unread");
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(unread);
  const [announceRow] = await db
    .select({
      id: changelogEntries.id,
      title: changelogEntries.title,
      content: changelogEntries.content,
      featuredImageUrl: changelogEntries.featuredImageUrl,
    })
    .from(changelogEntries)
    .where(
      and(
        entryVisible(viewer),
        scope.where,
        gt(changelogEntries.publishedAt, mark),
        gt(changelogEntries.publishedAt, announcedMark),
      ),
    )
    .orderBy(desc(changelogEntries.publishedAt), desc(changelogEntries.id))
    .limit(1);
  const [primaryCategory, announceSettings] = await Promise.all([
    announceRow ? primaryCategoryOf(db, announceRow.id) : Promise.resolve(null),
    widgetAnnouncementSettings(db),
  ]);
  return {
    count: row?.count ?? 0,
    announce: announceRow ? formatAnnounce(announceRow, primaryCategory) : null,
    autoOpen: Boolean(announceRow) && announceSettings.widgetAutoOpen,
    announcementStyle: announceSettings.widgetAnnouncementStyle,
  };
}
