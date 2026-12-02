// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, count as countOf, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { boards } from "../../database/quills/schema/boards";
import { changelogEntries } from "../../database/quills/schema/changelog";
import { posts } from "../../database/quills/schema/posts";
import {
  releaseNotifications,
  verifiedReleases,
} from "../../database/quills/schema/releases";
import { tickets } from "../../database/quills/schema/tickets";
import type { Database, QuillsActor } from "../framework/define-route";
import {
  collectReleaseScope,
  publicReleasePostFilter,
} from "../integrations/work-item-graph";
import { resolveAllowedTeamIds } from "../support/team-scope";

export async function summarizeReleases(
  db: Database,
  releaseIds: readonly TypeId<"verified_release">[],
) {
  const [statusRows, notifRows] = await Promise.all([
    db
      .select({
        status: verifiedReleases.status,
        count: countOf(),
      })
      .from(verifiedReleases)
      .groupBy(verifiedReleases.status),
    releaseIds.length
      ? db
          .select({
            releaseId: releaseNotifications.releaseId,
            count: countOf(),
          })
          .from(releaseNotifications)
          .where(inArray(releaseNotifications.releaseId, [...releaseIds]))
          .groupBy(releaseNotifications.releaseId)
      : [],
  ]);
  const byStatus = new Map(statusRows.map((row) => [row.status, row.count]));
  const notifiedByRelease = new Map(
    notifRows.map((row) => [row.releaseId, row.count]),
  );
  const draft = byStatus.get("draft") ?? 0;
  const approved = byStatus.get("approved") ?? 0;
  const shipped = byStatus.get("shipped") ?? 0;
  return {
    summary: { total: draft + approved + shipped, draft, shipped },
    notifiedByRelease,
  };
}

async function loadReleaseChangelog(
  db: Database,
  changelogEntryId: TypeId<"changelog"> | null,
) {
  if (!changelogEntryId) return null;
  const [row] = await db
    .select({
      id: changelogEntries.id,
      title: changelogEntries.title,
      content: changelogEntries.content,
      publishedAt: changelogEntries.publishedAt,
    })
    .from(changelogEntries)
    .where(
      and(
        eq(changelogEntries.id, changelogEntryId),
        isNull(changelogEntries.deletedAt),
      ),
    )
    .limit(1);
  return row ?? null;
}

async function loadShippedEntities(
  db: Database,
  postIds: readonly TypeId<"post">[],
  ticketIds: readonly TypeId<"ticket">[],
) {
  const [postRows, ticketRows] = await Promise.all([
    postIds.length
      ? db
          .select({
            id: posts.id,
            title: posts.title,
            boardName: boards.name,
            statusId: posts.statusId,
          })
          .from(posts)
          .innerJoin(boards, eq(boards.id, posts.boardId))
          .where(
            and(inArray(posts.id, [...postIds]), publicReleasePostFilter()),
          )
      : [],
    ticketIds.length
      ? db
          .select({
            id: tickets.id,
            number: tickets.number,
            title: tickets.title,
            statusId: tickets.statusId,
            teamId: tickets.assigneeTeamId,
          })
          .from(tickets)
          .where(
            and(inArray(tickets.id, [...ticketIds]), isNull(tickets.deletedAt)),
          )
      : [],
  ]);
  return { posts: postRows, tickets: ticketRows };
}

async function loadReleaseEntities(
  db: Database,
  release: typeof verifiedReleases.$inferSelect,
) {
  if (release.status === "draft") {
    const scope = await collectReleaseScope(db, {
      taskIds: release.taskIds,
      extraPostIds: release.postIds as TypeId<"post">[],
      extraTicketIds: release.ticketIds as TypeId<"ticket">[],
    });
    return {
      posts: scope.posts.map((p) => ({
        id: p.id,
        title: p.title,
        boardName: p.boardName,
        statusId: p.statusId,
      })),
      tickets: scope.tickets.map((t) => ({
        id: t.id,
        number: t.number,
        title: t.title,
        statusId: t.statusId,
        teamId: t.teamId,
      })),
      requesters: scope.requesters,
    };
  }
  const loaded = await loadShippedEntities(
    db,
    release.postIds as TypeId<"post">[],
    release.ticketIds as TypeId<"ticket">[],
  );
  return { ...loaded, requesters: null };
}

export async function scopeReleaseListIds(
  db: Database,
  actor: QuillsActor,
  actions: ReadonlySet<string>,
  rows: readonly (typeof verifiedReleases.$inferSelect)[],
) {
  const allPostIds = [
    ...new Set(rows.flatMap((r) => r.postIds as TypeId<"post">[])),
  ];
  const allTicketIds = [
    ...new Set(rows.flatMap((r) => r.ticketIds as TypeId<"ticket">[])),
  ];
  const [allowedTeamIds, visiblePosts, visibleTickets] = await Promise.all([
    resolveAllowedTeamIds(db, actor.workspaceId, actor, actions),
    allPostIds.length
      ? db
          .select({ id: posts.id })
          .from(posts)
          .innerJoin(boards, eq(boards.id, posts.boardId))
          .where(and(inArray(posts.id, allPostIds), publicReleasePostFilter()))
      : [],
    allTicketIds.length
      ? db
          .select({ id: tickets.id, teamId: tickets.assigneeTeamId })
          .from(tickets)
          .where(
            and(inArray(tickets.id, allTicketIds), isNull(tickets.deletedAt)),
          )
      : [],
  ]);
  const visiblePostSet = new Set<string>(visiblePosts.map((p) => p.id));
  const visibleTicketSet = new Set<string>(
    visibleTickets
      .filter(
        (t) =>
          !allowedTeamIds ||
          (t.teamId !== null && allowedTeamIds.includes(t.teamId)),
      )
      .map((t) => t.id),
  );
  return { visiblePostSet, visibleTicketSet };
}

function countVisibleRequesters(
  requesters: Array<{ postIds: string[]; ticketIds: string[] }> | null,
  visibleTickets: Array<{ id: string }>,
): number {
  if (!requesters) return 0;
  const visibleTicketIds = new Set(visibleTickets.map((t) => t.id));
  return requesters.filter(
    (r) =>
      r.postIds.length > 0 ||
      r.ticketIds.some((id) => visibleTicketIds.has(id)),
  ).length;
}

export async function hydrateVerifiedRelease(
  db: Database,
  actor: QuillsActor,
  actions: ReadonlySet<string>,
  releaseId: TypeId<"verified_release">,
) {
  const [release] = await db
    .select()
    .from(verifiedReleases)
    .where(eq(verifiedReleases.id, releaseId))
    .limit(1);
  if (!release) {
    throw new HTTPException(404, { message: "Verified release not found" });
  }
  const [changelog, allowedTeamIds, notifiedCount] = await Promise.all([
    loadReleaseChangelog(db, release.changelogEntryId),
    resolveAllowedTeamIds(db, actor.workspaceId, actor, actions),
    db.$count(
      releaseNotifications,
      eq(releaseNotifications.releaseId, release.id),
    ),
  ]);
  const loaded = await loadReleaseEntities(db, release);
  const visibleTickets = allowedTeamIds
    ? loaded.tickets.filter(
        (t) => t.teamId !== null && allowedTeamIds.includes(t.teamId),
      )
    : loaded.tickets;
  const visibleRequesterCount = countVisibleRequesters(
    loaded.requesters,
    visibleTickets,
  );
  return {
    release: {
      ...release,
      postIds: loaded.posts.map((p) => p.id),
      ticketIds: visibleTickets.map((t) => t.id),
    },
    changelog,
    posts: loaded.posts,
    tickets: visibleTickets.map(({ teamId: _teamId, ...ticket }) => ticket),
    tasks: [] as Array<{
      taskId: string;
      title: string;
      key: string | null;
      projectId: string;
      columnName: string | null;
      columnColor: string | null;
      done: boolean;
      assigneeName: string | null;
    }>,
    hiddenTaskCount: 0,
    pendingRequesterCount: Math.max(0, visibleRequesterCount - notifiedCount),
    notifiedCount,
  };
}
