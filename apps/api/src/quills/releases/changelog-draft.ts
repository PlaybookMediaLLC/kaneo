// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { eq } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../database/quills/schema/changelog";
import type { Database } from "../framework/define-route";
import type { ReleasePostNode } from "../integrations/work-item-graph";

export async function linkChangelogPosts(
  db: Database,
  changelogEntryId: TypeId<"changelog">,
  shippedPosts: readonly ReleasePostNode[],
) {
  if (shippedPosts.length === 0) return;
  await db
    .insert(changelogEntryPosts)
    .values(
      shippedPosts.map((post) => ({
        changelogEntryId,
        postId: post.id,
      })),
    )
    .onConflictDoNothing();
}

/** Creates the approval-pending changelog draft (`publishedAt: null`) and links its posts. */
export async function insertChangelogDraft(
  db: Database,
  draft: {
    title: string;
    content: string;
    principalId: TypeId<"principal"> | null;
    posts: readonly ReleasePostNode[];
  },
): Promise<TypeId<"changelog"> | null> {
  const [entry] = await db
    .insert(changelogEntries)
    .values({
      title: draft.title,
      content: draft.content,
      principalId: draft.principalId,
      publishedAt: null,
    })
    .returning({ id: changelogEntries.id });
  if (entry) await linkChangelogPosts(db, entry.id, draft.posts);
  return entry?.id ?? null;
}

/** Rewrites a linked changelog draft only while it is still unpublished and not deleted. */
export async function syncUnpublishedChangelogDraft(
  db: Database,
  changelogEntryId: TypeId<"changelog">,
  draft: {
    title: string;
    content: string;
    posts: readonly ReleasePostNode[];
    now: Date;
  },
) {
  const [entry] = await db
    .select({
      id: changelogEntries.id,
      publishedAt: changelogEntries.publishedAt,
      deletedAt: changelogEntries.deletedAt,
    })
    .from(changelogEntries)
    .where(eq(changelogEntries.id, changelogEntryId))
    .for("update");
  if (!entry || entry.deletedAt || entry.publishedAt) return;
  await db
    .update(changelogEntries)
    .set({ title: draft.title, content: draft.content, updatedAt: draft.now })
    .where(eq(changelogEntries.id, entry.id));
  await linkChangelogPosts(db, entry.id, draft.posts);
}
