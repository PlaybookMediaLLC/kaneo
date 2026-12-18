import { and, eq, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { principal } from "../../../database/quills/schema/auth";
import { posts, postVotes } from "../../../database/quills/schema/posts";
import type { Database } from "../../framework/define-route";
import { httpUrl } from "./viewer";

/** Up to 3 live, non-test, non-blocked, non-merged voters per linked post, ranked fairly per post. */
export async function votersForLinkedPosts(
  db: Database,
  postIds: Array<typeof posts.$inferSelect.id>,
) {
  const byPost = new Map<
    string,
    Array<{ name: string; avatarUrl: string | null }>
  >();
  if (!postIds.length) return byPost;
  const ranked = db
    .select({
      postId: postVotes.postId,
      name: principal.displayName,
      avatarUrl: principal.avatarUrl,
      rn: sql<number>`row_number() over (partition by ${postVotes.postId} order by ${postVotes.createdAt} asc, ${postVotes.principalId} asc)`.as(
        "rn",
      ),
    })
    .from(postVotes)
    .innerJoin(principal, eq(principal.id, postVotes.principalId))
    .where(
      and(
        inArray(postVotes.postId, postIds),
        eq(principal.type, "user"),
        inArray(principal.role, ["user", "member", "admin"]),
        isNull(principal.testOwnerPrincipalId),
        or(isNotNull(principal.userId), isNotNull(principal.kaneoUserId)),
        isNull(principal.blockedAt),
        isNull(principal.mergedIntoPrincipalId),
        sql`length(trim(coalesce(${principal.displayName}, ''))) > 0`,
      ),
    )
    .as("ranked");
  const rows = await db
    .select({
      postId: ranked.postId,
      name: ranked.name,
      avatarUrl: ranked.avatarUrl,
    })
    .from(ranked)
    .where(lte(ranked.rn, 3))
    .limit(Math.min(postIds.length * 3, 300));
  for (const row of rows) {
    const name = row.name?.trim();
    if (!name) continue;
    const key = String(row.postId);
    const list = byPost.get(key) ?? [];
    list.push({ name, avatarUrl: httpUrl(row.avatarUrl) });
    byPost.set(key, list);
  }
  return byPost;
}
