import { and, eq, exists, inArray, or, sql, type SQL } from "drizzle-orm";
import type { ChangelogCategoryId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../../openapi";
import { changelogEntries } from "../../../database/quills/schema/changelog";
import {
  changelogCategories,
  changelogEntryCategories,
} from "../../../database/quills/schema/changelog-categories";
import { idList as queryIdList } from "../../feedback/post-filters";
import { hashToken } from "../../framework/audience";
import type { Database } from "../../framework/define-route";

const categoryToken = z.string().trim().min(1).max(100);
const changelogCategoryIdSchema = flexibleToTypeIdSchema("changelog_category");

/** Shared query schema for optional multi-brand changelog category scoping. */
export const changelogScopeFields = {
  categoryIds: queryIdList("changelog_category"),
  categories: z
    .union([categoryToken, z.array(categoryToken).min(1).max(20)])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .optional()
    .openapi({
      description:
        "Category names (case-insensitive) or changelog_category IDs to scope the feed (1..20 items, each 1..100 chars). Pass repeated ?categories=A&categories=B to preserve commas.",
    }),
};

export type ChangelogScope =
  | { scoped: false; scopeKey: null; where: SQL }
  | {
      scoped: true;
      matchedIds: ChangelogCategoryId[];
      scopeKey: string | null;
      where: SQL;
    };

/**
 * Resolves optional `categoryIds` / `categories` query filters into matched category UUIDs and a
 * deterministic `scopeKey` for `quills.changelog_scope_reads`. Partitioning IDs vs names in
 * TypeScript prevents PostgreSQL invalid-uuid errors against the native `uuid` column.
 */
export async function resolveChangelogScope(
  db: Database,
  query: {
    categoryIds?: ChangelogCategoryId[];
    categories?: string[];
  },
): Promise<ChangelogScope> {
  const hasIds = Boolean(query.categoryIds?.length);
  const hasCats = Boolean(query.categories?.length);
  if (!hasIds && !hasCats) {
    return { scoped: false, scopeKey: null, where: sql`true` };
  }
  const parsedIds = new Set<ChangelogCategoryId>(query.categoryIds ?? []);
  const lowerNames = new Set<string>();
  for (const raw of query.categories ?? []) {
    const parsed = changelogCategoryIdSchema.safeParse(raw);
    if (parsed.success) parsedIds.add(parsed.data);
    else lowerNames.add(raw.toLowerCase());
  }
  const idList = [...parsedIds];
  const nameList = [...lowerNames];
  const conditions: SQL[] = [];
  if (idList.length) conditions.push(inArray(changelogCategories.id, idList));
  if (nameList.length)
    conditions.push(inArray(sql`lower(${changelogCategories.name})`, nameList));
  if (!conditions.length) {
    return { scoped: true, matchedIds: [], scopeKey: null, where: sql`false` };
  }
  const rows = await db
    .select({ id: changelogCategories.id })
    .from(changelogCategories)
    .where(conditions.length === 1 ? conditions[0]! : or(...conditions)!);
  const matchedIds = [...new Set(rows.map((row) => row.id))].sort();
  if (!matchedIds.length) {
    return { scoped: true, matchedIds: [], scopeKey: null, where: sql`false` };
  }
  const scopeKey = hashToken(matchedIds.join(",")).slice(0, 32);
  const where = exists(
    db
      .select({ one: sql`1` })
      .from(changelogEntryCategories)
      .where(
        and(
          eq(changelogEntryCategories.changelogEntryId, changelogEntries.id),
          inArray(changelogEntryCategories.categoryId, matchedIds),
        ),
      ),
  );
  return { scoped: true, matchedIds, scopeKey, where };
}
