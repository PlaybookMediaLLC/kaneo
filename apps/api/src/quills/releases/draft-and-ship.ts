// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { changelogEntries } from "../../database/quills/schema/changelog";
import { inAppNotifications } from "../../database/quills/schema/notifications";
import { posts } from "../../database/quills/schema/posts";
import {
  releaseNotifications,
  verifiedReleases,
} from "../../database/quills/schema/releases";
import { postStatuses } from "../../database/quills/schema/statuses";
import { tickets, ticketStatuses } from "../../database/quills/schema/tickets";
import type { Database, QuillsActor } from "../framework/define-route";
import { collectReleaseScope } from "../integrations/work-item-graph";
import { changeStatus } from "../support/ticket-lifecycle";
import { systemMessage } from "../support/ticket-view";
import { linkChangelogPosts } from "./changelog-draft";
import { buildPersonalReleaseMessage } from "./release-copy";
import { readInAppShippedPreferences } from "./shipped-preferences";

export { createVerifiedReleaseDraft } from "./create-draft";

function resolveBackdatedDisplayDate(
  existing: Date | null,
  now: Date,
): Date | null {
  if (!existing || existing > now) return null;
  return existing.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)
    ? null
    : existing;
}

/**
 * Approves a verified release draft:
 * 1. Publishes the changelog entry (with optional teammate edits) and syncs late-linked posts
 * 2. Moves linked feedback posts to the workspace's shipped (`category = 'complete'`) status
 * 3. Closes linked open support tickets via `changeStatus`
 * 4. Sends at most ONE consolidated personal notification per opted-in customer (enforced by the DB
 *    unique constraint on `(workspace_id, release_id, principal_id)`).
 */
export async function approveAndShipRelease(
  db: Database,
  actor: QuillsActor,
  releaseId: TypeId<"verified_release">,
  overrides?: { title?: string; content?: string; notify?: boolean },
) {
  const [release] = await db
    .select()
    .from(verifiedReleases)
    .where(eq(verifiedReleases.id, releaseId))
    .for("update");
  if (!release) {
    throw new HTTPException(404, { message: "Verified release not found" });
  }
  if (release.status === "shipped") {
    throw new HTTPException(409, { message: "Release was already shipped" });
  }

  const now = new Date();
  const finalTitle = overrides?.title?.trim() || release.title;
  const notify = overrides?.notify ?? true;

  // Lock the linked changelog row before posts/tickets to maintain a deterministic lock order.
  const [changelogEntry] = release.changelogEntryId
    ? await db
        .select({
          id: changelogEntries.id,
          publishedAt: changelogEntries.publishedAt,
          deletedAt: changelogEntries.deletedAt,
          displayDate: changelogEntries.displayDate,
        })
        .from(changelogEntries)
        .where(eq(changelogEntries.id, release.changelogEntryId))
        .for("update")
    : [];

  // Re-collect live scope so any newly added voters/posts/tickets before approval are included.
  const scope = await collectReleaseScope(db, {
    taskIds: release.taskIds,
    extraPostIds: release.postIds as TypeId<"post">[],
    extraTicketIds: release.ticketIds as TypeId<"ticket">[],
  });

  // 1. Move linked feedback posts to shipped (`category = 'complete'`).
  const [shippedStatus] = await db
    .select({ id: postStatuses.id })
    .from(postStatuses)
    .where(
      and(
        eq(postStatuses.category, "complete"),
        isNull(postStatuses.deletedAt),
      ),
    )
    .orderBy(asc(postStatuses.position))
    .limit(1);

  let shippedPostCount = 0;
  if (shippedStatus && scope.posts.length > 0) {
    const postIds = scope.posts.map((p) => p.id);
    const lockedPosts = await db
      .select({ id: posts.id })
      .from(posts)
      .where(and(inArray(posts.id, postIds), isNull(posts.deletedAt)))
      .orderBy(asc(posts.id))
      .for("update");
    if (lockedPosts.length > 0) {
      const updatedPosts = await db
        .update(posts)
        .set({ statusId: shippedStatus.id, updatedAt: now })
        .where(
          inArray(
            posts.id,
            lockedPosts.map((p) => p.id),
          ),
        )
        .returning({ id: posts.id });
      shippedPostCount = updatedPosts.length;
    }
  }

  // 2. Close linked open support tickets via `changeStatus`.
  let closedTicketCount = 0;
  if (scope.tickets.length > 0) {
    const statuses = await db
      .select()
      .from(ticketStatuses)
      .where(isNull(ticketStatuses.deletedAt))
      .orderBy(asc(ticketStatuses.position));
    const closedStatus = statuses.find((s) => s.category === "closed");
    const closedIds = new Set(
      statuses.filter((s) => s.category === "closed").map((s) => s.id),
    );
    if (closedStatus) {
      const liveTickets = await db
        .select()
        .from(tickets)
        .where(
          and(
            inArray(
              tickets.id,
              scope.tickets.map((t) => t.id),
            ),
            isNull(tickets.deletedAt),
          ),
        )
        .orderBy(asc(tickets.id))
        .for("update");
      for (const ticket of liveTickets) {
        if (closedIds.has(ticket.statusId)) continue;
        await changeStatus(db, actor, ticket, closedStatus, false);
        await systemMessage(
          db,
          ticket.id,
          `Shipped in verified release ${release.version}. Reply anytime if you still need help.`,
          {
            kind: "ticket_status_changed",
            stageLabel: release.version,
            closed: true,
          },
        );
        closedTicketCount += 1;
      }
    }
  }

  // 3. Sync late-linked posts into changelog_entry_posts and publish the linked changelog draft.
  const changelogPublishedNow = Boolean(
    changelogEntry &&
    !changelogEntry.deletedAt &&
    (!changelogEntry.publishedAt || changelogEntry.publishedAt > now),
  );
  if (changelogEntry && !changelogEntry.deletedAt) {
    await linkChangelogPosts(db, changelogEntry.id, scope.posts);
    await db
      .update(changelogEntries)
      .set({
        title: finalTitle,
        ...(overrides?.content !== undefined
          ? { content: overrides.content }
          : {}),
        ...(changelogPublishedNow
          ? {
              publishedAt: now,
              displayDate: resolveBackdatedDisplayDate(
                changelogEntry.displayDate,
                now,
              ),
              notifiedAt: now,
            }
          : {}),
        updatedAt: now,
      })
      .where(eq(changelogEntries.id, changelogEntry.id));

    if (changelogPublishedNow) {
      const { flagLinkedArticlesOnChangelogPublish } =
        await import("../content/help-center/freshness");
      await flagLinkedArticlesOnChangelogPublish(
        db,
        changelogEntry.id,
        finalTitle,
        scope.posts.map((p) => p.id),
      );
    }
  }

  // 4. Send strictly ONE deduplicated personal message per opted-in customer requester.
  let notifiedCount = 0;
  if (notify && scope.requesters.length > 0) {
    const postTitlesById = new Map(scope.posts.map((p) => [p.id, p.title]));
    const inAppAllowed = await readInAppShippedPreferences(
      db,
      scope.requesters.map((r) => r.principalId),
    );
    for (const digest of scope.requesters) {
      if (inAppAllowed.get(digest.principalId) === false) continue;
      const { subject, body } = buildPersonalReleaseMessage(
        release.version,
        finalTitle,
        digest,
        postTitlesById,
      );
      const [inserted] = await db
        .insert(releaseNotifications)
        .values({
          releaseId: release.id,
          principalId: digest.principalId,
          channel: "in_app",
          subject,
          body,
          quotedText: digest.quotedText,
          postIds: digest.postIds,
          ticketIds: digest.ticketIds,
          sentAt: now,
        })
        .onConflictDoNothing()
        .returning({ id: releaseNotifications.id });
      if (!inserted) continue;

      await db.insert(inAppNotifications).values({
        principalId: digest.principalId,
        type: "release_shipped",
        title: subject.slice(0, 255),
        body,
        postId: digest.postIds[0] ?? null,
        metadata: {
          releaseId: release.id,
          version: release.version,
          changelogEntryId: release.changelogEntryId,
          postIds: digest.postIds,
          ticketIds: digest.ticketIds,
          quotedText: digest.quotedText,
        },
      });
      notifiedCount += 1;
    }
  }

  // 5. Mark release shipped.
  const [shipped] = await db
    .update(verifiedReleases)
    .set({
      title: finalTitle,
      postIds: scope.posts.map((p) => p.id),
      ticketIds: scope.tickets.map((t) => t.id),
      status: "shipped",
      approvedAt: now,
      approvedByPrincipalId: actor.principalId,
      shippedAt: now,
      updatedAt: now,
    })
    .where(eq(verifiedReleases.id, release.id))
    .returning();

  return {
    release: shipped!,
    shippedPostCount,
    closedTicketCount,
    notifiedCount,
    changelogPublishedNow,
  };
}
