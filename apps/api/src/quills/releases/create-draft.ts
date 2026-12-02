// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { eq, sql } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { verifiedReleases } from "../../database/quills/schema/releases";
import type { Database } from "../framework/define-route";
import {
  collectReleaseScope,
  type ReleaseScope,
} from "../integrations/work-item-graph";
import {
  insertChangelogDraft,
  syncUnpublishedChangelogDraft,
} from "./changelog-draft";
import { filterNewCandidates } from "./new-candidates";
import { buildChangelogDraftMarkdown } from "./release-copy";
import type { VerifiedReleaseRow, VerifyReleaseInput } from "./release-types";

/** Merges a GitHub release into the draft its earlier tag push created, keeping its changelog draft in step. */
async function upgradeTagDraftToRelease(
  db: Database,
  existing: VerifiedReleaseRow,
  input: VerifyReleaseInput,
): Promise<VerifiedReleaseRow> {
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
  const title = input.title?.trim() || existing.title;
  const content =
    input.content?.trim() ||
    buildChangelogDraftMarkdown(
      input.version,
      title,
      scope.posts,
      scope.tickets,
    );
  const now = new Date();
  const [upgraded] = await db
    .update(verifiedReleases)
    .set({
      source: "github_release",
      title,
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
    await syncUnpublishedChangelogDraft(db, existing.changelogEntryId, {
      title,
      content,
      posts: scope.posts,
      now,
    });
  }
  return upgraded!;
}

async function findReleaseByVersion(
  db: Database,
  version: string,
): Promise<VerifiedReleaseRow | undefined> {
  const [release] = await db
    .select()
    .from(verifiedReleases)
    .where(eq(verifiedReleases.version, version))
    .limit(1);
  return release;
}

async function findDeploymentReleaseBySha(
  db: Database,
  input: VerifyReleaseInput,
): Promise<VerifiedReleaseRow | undefined> {
  if (input.source !== "github_deployment" || !input.commitSha) return;
  const [existingBySha] = await db
    .select()
    .from(verifiedReleases)
    .where(eq(verifiedReleases.commitSha, input.commitSha))
    .limit(1);
  return existingBySha;
}

function isEmptyAutomaticDraft(
  source: VerifyReleaseInput["source"],
  scope: ReleaseScope,
  explicitContent: string | null,
): boolean {
  return (
    (source === "github_tag" || source === "github_deployment") &&
    scope.taskIds.length === 0 &&
    scope.posts.length === 0 &&
    scope.tickets.length === 0 &&
    !explicitContent
  );
}

interface NewReleaseDraft {
  shippedRefs: string[];
  scope: ReleaseScope;
  explicitContent: string | null;
}

async function insertReleaseDraft(
  db: Database,
  input: VerifyReleaseInput,
  draft: NewReleaseDraft,
): Promise<{ release: VerifiedReleaseRow; created: boolean }> {
  const { scope } = draft;
  const title = input.title?.trim() || `Release ${input.version}`;
  const draftContent =
    draft.explicitContent ||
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
      shippedRefs: draft.shippedRefs,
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
    const raced = await findReleaseByVersion(db, input.version);
    return { release: raced!, created: false as const };
  }

  // Create the changelog draft only after winning the release insert.
  const changelogEntryId = await insertChangelogDraft(db, {
    title,
    content: draftContent,
    principalId: input.authorPrincipalId ?? null,
    posts: scope.posts,
  });
  const [release] = await db
    .update(verifiedReleases)
    .set({ changelogEntryId })
    .where(eq(verifiedReleases.id, inserted.id))
    .returning();

  return { release: release!, created: true as const };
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

  const existing = await findReleaseByVersion(db, input.version);
  if (existing) {
    const upgradesTagDraft =
      existing.status === "draft" &&
      existing.source === "github_tag" &&
      input.source === "github_release";
    return {
      release: upgradesTagDraft
        ? await upgradeTagDraftToRelease(db, existing, input)
        : existing,
      created: false as const,
    };
  }

  const existingBySha = await findDeploymentReleaseBySha(db, input);
  if (existingBySha) {
    return {
      release: input.skipEmptyDraft ? null : existingBySha,
      created: false as const,
    };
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
    isEmptyAutomaticDraft(input.source, scope, explicitContent)
  ) {
    return { release: null, created: false as const };
  }
  return insertReleaseDraft(db, input, {
    shippedRefs: filtered.shippedRefs,
    scope,
    explicitContent,
  });
}
