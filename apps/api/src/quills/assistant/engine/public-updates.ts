import { and, desc, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { settings } from "../../../database/quills/schema/auth";
import { changelogEntries } from "../../../database/quills/schema/changelog";
import { posts } from "../../../database/quills/schema/posts";
import type { Database } from "../../framework/define-route";
import { portalPaths } from "../../portal/paths";
import { entryVisible } from "../../portal/feedback/changelog";
import {
  postVisible,
  viewerFor,
  visibleBoards,
} from "../../portal/feedback/viewer";
import type { Source } from "./retrieval";

async function anonymousViewer(db: Database) {
  const viewer = await viewerFor(db, "portal", {
    principalId: null,
    customerId: null,
    account: null,
  }).catch((error: unknown) => {
    if (
      error instanceof HTTPException &&
      (error.status === 403 || error.status === 404)
    )
      return null;
    throw error;
  });
  if (!viewer) return null;
  const [workspace] = await db
    .select({ id: settings.workspaceId })
    .from(settings)
    .limit(1);
  return workspace ? { workspace, viewer } : null;
}

/** Always use the signed-out public audience, even for identified visitors. */
export async function publicUpdates(
  db: Database,
  knowledge: { posts?: boolean; changelog?: boolean },
  query: string,
) {
  const audience = await anonymousViewer(db);
  if (!audience) return [];
  const { viewer, workspace } = audience;
  const results: Source[] = [];

  const match = (table: typeof posts | typeof changelogEntries) =>
    sql`to_tsvector('english',${table.title} || ' ' || ${table.content}) @@ plainto_tsquery('english',${query})`;
  if (knowledge.posts) {
    const boards = await visibleBoards(db, viewer);
    const rows = await db
      .select({
        id: posts.id,
        title: posts.title,
        excerpt: sql<string>`left(${posts.content},1200)`,
      })
      .from(posts)
      .where(
        and(
          postVisible(
            viewer,
            boards.map((board) => board.id),
          ),
          match(posts),
        ),
      )
      .orderBy(desc(posts.createdAt))
      .limit(5);
    for (const row of rows)
      results.push({
        ...row,
        type: "post",
        url: portalPaths.post(workspace.id, row.id),
      });
  }
  if (knowledge.changelog) {
    const rows = await db
      .select({
        id: changelogEntries.id,
        title: changelogEntries.title,
        excerpt: sql<string>`left(${changelogEntries.content},1200)`,
      })
      .from(changelogEntries)
      .where(and(entryVisible(viewer), match(changelogEntries)))
      .orderBy(desc(changelogEntries.publishedAt))
      .limit(5);
    for (const row of rows)
      results.push({
        ...row,
        type: "changelog",
        url: portalPaths.changelogEntry(workspace.id, row.id),
      });
  }
  return results;
}
