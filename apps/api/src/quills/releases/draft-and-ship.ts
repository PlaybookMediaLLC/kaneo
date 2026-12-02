// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../database/quills/schema/changelog";
import {
  inAppNotifications,
  notificationPreferences,
} from "../../database/quills/schema/notifications";
import { posts } from "../../database/quills/schema/posts";
import {
  releaseNotifications,
  verifiedReleases,
  type ReleaseSource,
} from "../../database/quills/schema/releases";
import { postStatuses } from "../../database/quills/schema/statuses";
import { tickets, ticketStatuses } from "../../database/quills/schema/tickets";
import { readSettingsKey } from "../feedback/settings-json";
import type { Database, QuillsActor } from "../framework/define-route";
import {
  collectReleaseScope,
  type ReleasePostNode,
  type ReleaseRequesterDigest,
  type ReleaseTicketNode,
} from "../integrations/work-item-graph";
import { MAIL_TYPES } from "../portal/unsubscribe-token";
import { changeStatus } from "../support/ticket-lifecycle";
import { systemMessage } from "../support/ticket-view";

export type VerifiedReleaseRow = typeof verifiedReleases.$inferSelect;

export interface TaskShippedRef {
  taskId: string;
  ref: string;
}

export interface VerifyReleaseInput {
  version: string;
  title?: string;
  content?: string | null;
  source: ReleaseSource;
  externalUrl?: string | null;
  commitSha?: string | null;
  taskIds?: readonly string[];
  taskRefs?: readonly TaskShippedRef[];
  extraPostIds?: readonly TypeId<"post">[];
  extraTicketIds?: readonly TypeId<"ticket">[];
  authorPrincipalId?: TypeId<"principal"> | null;
  excludePreviouslyVerified?: boolean;
  skipEmptyDraft?: boolean;
}

/**
 * Generates an approval-pending customer-facing changelog draft grouped by board/audience.
 */
export function buildChangelogDraftMarkdown(
  version: string,
  title: string,
  shippedPosts: readonly ReleasePostNode[],
  shippedTickets: readonly ReleaseTicketNode[],
): string {
  const lines: string[] = [`# ${title || `Release ${version}`}`, ""];
  if (shippedPosts.length > 0) {
    const byBoard = new Map<string, ReleasePostNode[]>();
    for (const post of shippedPosts) {
      const list = byBoard.get(post.boardName) ?? [];
      list.push(post);
      byBoard.set(post.boardName, list);
    }
    for (const [boardName, items] of byBoard) {
      lines.push(`## ${boardName}`, "");
      for (const item of items) {
        lines.push(`- **${item.title}**`);
      }
      lines.push("");
    }
  }
  if (shippedTickets.length > 0) {
    lines.push("## Fixes & support requests", "");
    for (const ticket of shippedTickets) {
      lines.push(`- ${ticket.title}`);
    }
    lines.push("");
  }
  if (shippedPosts.length === 0 && shippedTickets.length === 0) {
    lines.push(`Release ${version} is live.`);
  }
  return lines.join("\n").trim();
}

/**
 * Builds ONE personal, consolidated message per customer quoting their own original request words
 * and summarizing every request/ticket shipped in this release.
 */
export function buildPersonalReleaseMessage(
  version: string,
  title: string,
  digest: ReleaseRequesterDigest,
  postTitlesById: ReadonlyMap<string, string>,
): { subject: string; body: string } {
  const subject = `Shipped in ${version}: ${title}`;
  const greeting = digest.displayName
    ? `Hi ${digest.displayName},`
    : "Hi there,";
  const shippedTitles = digest.postIds
    .map((id) => postTitlesById.get(id))
    .filter((t): t is string => Boolean(t));

  const parts: string[] = [
    greeting,
    "",
    `Good news — ${title} (${version}) just shipped to production.`,
  ];

  if (digest.quotedText) {
    parts.push("", `You previously asked: "${digest.quotedText}"`);
  }

  if (shippedTitles.length === 1) {
    parts.push("", `Your request "${shippedTitles[0]}" is now live.`);
  } else if (shippedTitles.length > 1) {
    parts.push(
      "",
      "These requests you followed are now live:",
      ...shippedTitles.map((t) => `- ${t}`),
    );
  }

  if (digest.ticketIds.length > 0) {
    parts.push(
      "",
      "We've marked your related support ticket as resolved. Reply anytime if anything still needs attention and it will reopen automatically.",
    );
  }

  return { subject, body: parts.join("\n") };
}

async function filterNewCandidates(
  db: Database,
  input: VerifyReleaseInput,
  excludeReleaseId?: TypeId<"verified_release">,
): Promise<{ taskIds: string[]; shippedRefs: string[] }> {
  const rawTaskRefs = (input.taskRefs ?? []).filter(
    (entry) => Boolean(entry.taskId) && Boolean(entry.ref),
  );
  const rawTaskIds = [
    ...new Set([
      ...(input.taskIds ?? []).filter(Boolean),
      ...rawTaskRefs.map((entry) => entry.taskId),
    ]),
  ];
  if (!input.excludePreviouslyVerified) {
    return {
      taskIds: rawTaskIds,
      shippedRefs: [...new Set(rawTaskRefs.map((entry) => entry.ref))],
    };
  }

  const priorRows = await db
    .select({
      id: verifiedReleases.id,
      source: verifiedReleases.source,
      status: verifiedReleases.status,
      taskIds: verifiedReleases.taskIds,
      shippedRefs: verifiedReleases.shippedRefs,
    })
    .from(verifiedReleases)
    .where(
      excludeReleaseId ? ne(verifiedReleases.id, excludeReleaseId) : undefined,
    );

  const ignoreDeploymentDrafts =
    input.source === "github_release" || input.source === "github_tag";
  const priorShippedRefs = new Set<string>();
  const priorLegacyTaskIds = new Set<string>();
  const priorAllTaskIds = new Set<string>();

  for (const prior of priorRows) {
    if (
      ignoreDeploymentDrafts &&
      prior.source === "github_deployment" &&
      prior.status === "draft"
    ) {
      continue;
    }
    const refs = Array.isArray(prior.shippedRefs) ? prior.shippedRefs : [];
    const tasks = Array.isArray(prior.taskIds) ? prior.taskIds : [];
    for (const taskId of tasks) priorAllTaskIds.add(taskId);
    if (refs.length > 0) {
      for (const ref of refs) priorShippedRefs.add(ref);
    } else {
      for (const taskId of tasks) priorLegacyTaskIds.add(taskId);
    }
  }

  if (rawTaskRefs.length > 0) {
    const kept = rawTaskRefs.filter(
      (entry) =>
        !priorShippedRefs.has(entry.ref) &&
        !priorLegacyTaskIds.has(entry.taskId),
    );
    const taskIds = new Set(kept.map((entry) => entry.taskId));
    for (const extraTaskId of input.taskIds ?? []) {
      if (extraTaskId && !priorAllTaskIds.has(extraTaskId)) {
        taskIds.add(extraTaskId);
      }
    }
    return {
      taskIds: [...taskIds],
      shippedRefs: [...new Set(kept.map((entry) => entry.ref))],
    };
  }

  return {
    taskIds: rawTaskIds.filter((taskId) => !priorAllTaskIds.has(taskId)),
    shippedRefs: [],
  };
}

function resolveBackdatedDisplayDate(
  existing: Date | null,
  now: Date,
): Date | null {
  if (!existing || existing > now) return null;
  return existing.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)
    ? null
    : existing;
}

async function readInAppShippedPreferences(
  db: Database,
  principalIds: readonly TypeId<"principal">[],
): Promise<Map<TypeId<"principal">, boolean>> {
  const allowed = new Map<TypeId<"principal">, boolean>();
  if (principalIds.length === 0) return allowed;

  const [prefRows, rawDefaults] = await Promise.all([
    db
      .select({
        principalId: notificationPreferences.principalId,
        matrix: notificationPreferences.matrix,
      })
      .from(notificationPreferences)
      .where(inArray(notificationPreferences.principalId, [...principalIds])),
    readSettingsKey(db, "metadata", "notificationDefaults"),
  ]);

  let workspaceDefault: boolean | undefined;
  if (rawDefaults && typeof rawDefaults === "object") {
    const matrix = (rawDefaults as Record<string, unknown>).matrix;
    if (matrix && typeof matrix === "object" && !Array.isArray(matrix)) {
      const entry = (matrix as Record<string, unknown>)[
        MAIL_TYPES.unsubscribe_shipped
      ];
      if (entry && typeof entry === "object" && !Array.isArray(entry)) {
        const inApp = (entry as Record<string, unknown>).inApp;
        if (typeof inApp === "boolean") workspaceDefault = inApp;
      }
    }
  }

  const byPrincipal = new Map(
    prefRows.map((row) => [row.principalId, row.matrix]),
  );
  for (const principalId of principalIds) {
    const personal =
      byPrincipal.get(principalId)?.[MAIL_TYPES.unsubscribe_shipped]?.inApp;
    const enabled =
      typeof personal === "boolean"
        ? personal
        : typeof workspaceDefault === "boolean"
          ? workspaceDefault
          : true;
    allowed.set(principalId, enabled);
  }
  return allowed;
}

/**
 * Records a verified release in `draft` status and creates an unpublished approval-pending
 * changelog draft (`publishedAt: null`). Zero customer notifications are sent until a teammate
 * explicitly approves and ships the release.
 */
export async function createVerifiedReleaseDraft(
  db: Database,
  input: VerifyReleaseInput & { skipEmptyDraft: true },
): Promise<{ release: VerifiedReleaseRow | null; created: boolean }>;
export async function createVerifiedReleaseDraft(
  db: Database,
  input: VerifyReleaseInput & { skipEmptyDraft?: false },
): Promise<{ release: VerifiedReleaseRow; created: boolean }>;
export async function createVerifiedReleaseDraft(
  db: Database,
  input: VerifyReleaseInput,
): Promise<{ release: VerifiedReleaseRow | null; created: boolean }> {
  // Serialize verified release creation/upgrade per workspace with a fail-loud GUC advisory lock.
  await db.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext('quills-verified-release-ws'), hashtext(current_setting('quills.workspace_id')))`,
  );

  const [existing] = await db
    .select()
    .from(verifiedReleases)
    .where(eq(verifiedReleases.version, input.version))
    .limit(1);

  if (existing) {
    if (
      existing.status === "draft" &&
      existing.source === "github_tag" &&
      input.source === "github_release"
    ) {
      const filtered = await filterNewCandidates(db, input, existing.id);
      const mergedTaskIds = [
        ...new Set([...existing.taskIds, ...filtered.taskIds]),
      ];
      const mergedRefs = [
        ...new Set([...existing.shippedRefs, ...filtered.shippedRefs]),
      ];
      const scope = await collectReleaseScope(db, {
        taskIds: mergedTaskIds,
        extraPostIds: [
          ...(existing.postIds as TypeId<"post">[]),
          ...(input.extraPostIds ?? []),
        ],
        extraTicketIds: [
          ...(existing.ticketIds as TypeId<"ticket">[]),
          ...(input.extraTicketIds ?? []),
        ],
      });
      const upgradedTitle = input.title?.trim() || existing.title;
      const upgradedContent =
        input.content?.trim() ||
        buildChangelogDraftMarkdown(
          input.version,
          upgradedTitle,
          scope.posts,
          scope.tickets,
        );
      const now = new Date();
      const [upgraded] = await db
        .update(verifiedReleases)
        .set({
          source: "github_release",
          title: upgradedTitle,
          externalUrl: input.externalUrl ?? existing.externalUrl,
          commitSha: input.commitSha ?? existing.commitSha,
          taskIds: scope.taskIds,
          shippedRefs: mergedRefs,
          postIds: scope.posts.map((p) => p.id),
          ticketIds: scope.tickets.map((t) => t.id),
          updatedAt: now,
        })
        .where(eq(verifiedReleases.id, existing.id))
        .returning();

      if (existing.changelogEntryId) {
        const [entry] = await db
          .select({
            id: changelogEntries.id,
            publishedAt: changelogEntries.publishedAt,
            deletedAt: changelogEntries.deletedAt,
          })
          .from(changelogEntries)
          .where(eq(changelogEntries.id, existing.changelogEntryId))
          .for("update");
        if (entry && !entry.deletedAt && !entry.publishedAt) {
          await db
            .update(changelogEntries)
            .set({
              title: upgradedTitle,
              content: upgradedContent,
              updatedAt: now,
            })
            .where(eq(changelogEntries.id, entry.id));
          if (scope.posts.length > 0) {
            await db
              .insert(changelogEntryPosts)
              .values(
                scope.posts.map((post) => ({
                  changelogEntryId: entry.id,
                  postId: post.id,
                })),
              )
              .onConflictDoNothing();
          }
        }
      }

      return { release: upgraded!, created: false as const };
    }
    return { release: existing, created: false as const };
  }

  if (input.source === "github_deployment" && input.commitSha) {
    const [existingBySha] = await db
      .select()
      .from(verifiedReleases)
      .where(eq(verifiedReleases.commitSha, input.commitSha))
      .limit(1);
    if (existingBySha) {
      return {
        release: input.skipEmptyDraft ? null : existingBySha,
        created: false as const,
      };
    }
  }

  const filtered = await filterNewCandidates(db, input);
  const scope = await collectReleaseScope(db, {
    taskIds: filtered.taskIds,
    extraPostIds: input.extraPostIds,
    extraTicketIds: input.extraTicketIds,
  });

  const explicitContent = input.content?.trim() || null;
  if (
    input.skipEmptyDraft &&
    (input.source === "github_tag" || input.source === "github_deployment") &&
    scope.taskIds.length === 0 &&
    scope.posts.length === 0 &&
    scope.tickets.length === 0 &&
    !explicitContent
  ) {
    return { release: null, created: false as const };
  }

  const title = input.title?.trim() || `Release ${input.version}`;
  const draftContent =
    explicitContent ||
    buildChangelogDraftMarkdown(
      input.version,
      title,
      scope.posts,
      scope.tickets,
    );

  // Insert verified_releases first so a conflicting version never leaves an orphan changelog row.
  const [inserted] = await db
    .insert(verifiedReleases)
    .values({
      version: input.version,
      title,
      source: input.source,
      externalUrl: input.externalUrl ?? null,
      commitSha: input.commitSha ?? null,
      taskIds: scope.taskIds,
      shippedRefs: filtered.shippedRefs,
      postIds: scope.posts.map((p) => p.id),
      ticketIds: scope.tickets.map((t) => t.id),
      changelogEntryId: null,
      status: "draft",
    })
    .onConflictDoNothing({
      target: [verifiedReleases.workspaceId, verifiedReleases.version],
    })
    .returning();

  if (!inserted) {
    const [raced] = await db
      .select()
      .from(verifiedReleases)
      .where(eq(verifiedReleases.version, input.version))
      .limit(1);
    return { release: raced!, created: false as const };
  }

  // Create approval-pending changelog draft (publishedAt = null) only after winning the release insert.
  const [entry] = await db
    .insert(changelogEntries)
    .values({
      title,
      content: draftContent,
      principalId: input.authorPrincipalId ?? null,
      publishedAt: null,
    })
    .returning({ id: changelogEntries.id });

  if (entry && scope.posts.length > 0) {
    await db
      .insert(changelogEntryPosts)
      .values(
        scope.posts.map((post) => ({
          changelogEntryId: entry.id,
          postId: post.id,
        })),
      )
      .onConflictDoNothing();
  }

  const [release] = await db
    .update(verifiedReleases)
    .set({ changelogEntryId: entry?.id ?? null })
    .where(eq(verifiedReleases.id, inserted.id))
    .returning();

  return { release: release!, created: true as const };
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
    if (scope.posts.length > 0) {
      await db
        .insert(changelogEntryPosts)
        .values(
          scope.posts.map((post) => ({
            changelogEntryId: changelogEntry.id,
            postId: post.id,
          })),
        )
        .onConflictDoNothing();
    }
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
