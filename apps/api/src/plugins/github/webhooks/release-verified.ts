import { and, eq, inArray, isNull } from "drizzle-orm";
import db from "../../../database";
import {
  externalLinkTable,
  projectTable,
  workspaceTable,
} from "../../../database/schema";
import {
  QuillsWorkspaceUnavailable,
  withQuillsSystemWorkspace,
} from "../../../database/quills/client";
import { recordQuillsChange } from "../../../quills/events";
import { wakeQuillsWorkspace } from "../../../quills/jobs/wake-hook";
import { createVerifiedReleaseDraft } from "../../../quills/releases/create-draft";
import type { TaskShippedRef } from "../../../quills/releases/release-types";
import { findAllIntegrationsByRepo } from "../services/task-service";
import { parseLinkMetadata } from "../utils/parse-link-metadata";

type RepoRef = {
  repository: {
    id: number;
    owner: { login: string };
    name: string;
  };
  installation?: { id: number };
};

export type ReleasePublishedPayload = RepoRef & {
  action: string;
  release: {
    tag_name: string;
    name?: string | null;
    body?: string | null;
    html_url?: string | null;
    target_commitish?: string | null;
    draft?: boolean;
    prerelease?: boolean;
  };
};

export type DeploymentStatusPayload = RepoRef & {
  deployment_status: {
    state: string;
    environment?: string | null;
    target_url?: string | null;
  };
  deployment: {
    sha: string;
    ref: string;
    environment?: string | null;
  };
};

export type TagPushPayload = RepoRef & {
  ref: string;
  deleted?: boolean;
  after?: string | null;
  compare?: string | null;
};

const PRERELEASE_TAG_RE =
  /(?:^|[-.])(alpha|beta|rc|canary|next|dev|preview)(?:[.-]|\d|$)/i;
const COMMIT_SHA_RE = /^[0-9a-f]{40,64}$/i;
const ZERO_SHA_RE = /^0+$/;

export function isPrereleaseTag(version: string): boolean {
  return PRERELEASE_TAG_RE.test(version);
}

export function isValidCommitSha(
  value: string | null | undefined,
): value is string {
  return typeof value === "string" && COMMIT_SHA_RE.test(value.trim());
}

export function isZeroSha(value: string | null | undefined): boolean {
  return typeof value === "string" && ZERO_SHA_RE.test(value.trim());
}

export function clampText(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value;
}

type RepoRelease = {
  version: string;
  title: string;
  content?: string | null;
  source: "github_release" | "github_tag" | "github_deployment";
  externalUrl?: string | null;
  commitSha?: string | null;
};

type NormalizedRelease = NonNullable<ReturnType<typeof normalizeRelease>>;

type RepoIntegration = Awaited<
  ReturnType<typeof findAllIntegrationsByRepo>
>[number];

function safeExternalUrl(value: string | null | undefined): string | null {
  const raw = value?.trim() ?? null;
  if (!raw || raw.length > 2000 || !/^https?:\/\//i.test(raw)) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

function normalizeRelease(release: RepoRelease) {
  const version = clampText(release.version.trim(), 120);
  if (!version) return null;
  return {
    version,
    title: clampText(release.title.trim() || `Release ${version}`, 200),
    content: release.content?.trim()
      ? clampText(release.content.trim(), 50_000)
      : null,
    source: release.source,
    externalUrl: safeExternalUrl(release.externalUrl),
    commitSha: isValidCommitSha(release.commitSha)
      ? release.commitSha.trim()
      : null,
  };
}

/** A deployment only verifies PRs whose merge commit is the deployed commit. */
function isShippedByRelease(
  meta: { merged?: unknown; mergeCommitSha?: unknown },
  release: Pick<NormalizedRelease, "source" | "commitSha">,
): boolean {
  if (meta.merged !== true) return false;
  if (release.source !== "github_deployment") return true;
  if (!release.commitSha || typeof meta.mergeCommitSha !== "string") {
    return false;
  }
  return meta.mergeCommitSha.toLowerCase() === release.commitSha.toLowerCase();
}

async function activeWorkspaceByProject(integrations: RepoIntegration[]) {
  const projectIds = [...new Set(integrations.map((i) => i.projectId))];
  const projects = await db
    .select({ id: projectTable.id, workspaceId: projectTable.workspaceId })
    .from(projectTable)
    .innerJoin(
      workspaceTable,
      and(
        eq(workspaceTable.id, projectTable.workspaceId),
        isNull(workspaceTable.archivedAt),
      ),
    )
    .where(inArray(projectTable.id, projectIds));
  return new Map(projects.map((p) => [p.id, p.workspaceId]));
}

async function collectRefsByWorkspace(
  integrations: RepoIntegration[],
  workspaceByProject: ReadonlyMap<string, string>,
  release: NormalizedRelease,
) {
  const refsByWorkspace = new Map<string, Map<string, TaskShippedRef>>();
  for (const integration of integrations) {
    const workspaceId = workspaceByProject.get(integration.projectId);
    if (!workspaceId) continue;

    const links = await db.query.externalLinkTable.findMany({
      where: and(
        eq(externalLinkTable.integrationId, integration.id),
        eq(externalLinkTable.resourceType, "pull_request"),
      ),
    });

    const bucket =
      refsByWorkspace.get(workspaceId) ?? new Map<string, TaskShippedRef>();
    for (const link of links) {
      const meta = parseLinkMetadata(link.metadata, {
        externalLinkId: link.id,
        source: "release_verified",
      });
      if (!isShippedByRelease(meta, release)) continue;
      bucket.set(link.id, { taskId: link.taskId, ref: link.id });
    }
    refsByWorkspace.set(workspaceId, bucket);
  }
  return refsByWorkspace;
}

async function draftInWorkspace(
  workspaceId: string,
  release: NormalizedRelease,
  taskRefs: TaskShippedRef[],
) {
  const drafted = await withQuillsSystemWorkspace(workspaceId, async (tx) => {
    const base = { ...release, taskRefs, excludePreviouslyVerified: true };
    const result =
      release.source === "github_tag" || release.source === "github_deployment"
        ? await createVerifiedReleaseDraft(tx, {
            ...base,
            skipEmptyDraft: true,
          })
        : await createVerifiedReleaseDraft(tx, {
            ...base,
            skipEmptyDraft: false,
          });
    if (result.created && result.release) {
      await recordQuillsChange(tx, null, {
        type: "release.verified",
        entityType: "verified_release",
        entityId: result.release.id,
        payload: {
          version: result.release.version,
          source: result.release.source,
        },
      });
    }
    return result;
  });
  if (drafted.created && drafted.release) {
    wakeQuillsWorkspace(workspaceId);
  }
}

/**
 * Resolves merged GitHub PR external links for a repository's connected Kaneo projects, groups
 * shipped task refs by active workspace, and records a verified release draft in Quills (#298).
 * Never sends customer notifications directly — teammates approve the generated draft first.
 */
async function recordRepoVerifiedRelease(
  payload: RepoRef,
  rawRelease: RepoRelease,
) {
  const release = normalizeRelease(rawRelease);
  if (!release) return;

  const integrations = await findAllIntegrationsByRepo(payload);
  if (!integrations.length) return;

  const workspaceByProject = await activeWorkspaceByProject(integrations);
  const refsByWorkspace = await collectRefsByWorkspace(
    integrations,
    workspaceByProject,
    release,
  );

  const errors: unknown[] = [];
  for (const [workspaceId, refMap] of refsByWorkspace) {
    try {
      await draftInWorkspace(workspaceId, release, [...refMap.values()]);
    } catch (error) {
      if (error instanceof QuillsWorkspaceUnavailable) continue;
      errors.push(error);
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) {
    throw new AggregateError(
      errors,
      `Failed to record verified release ${release.version} for ${errors.length} workspaces`,
    );
  }
}

export async function handleReleasePublished(payload: ReleasePublishedPayload) {
  if (payload.action !== "published") return;
  if (payload.release.draft || payload.release.prerelease) return;
  const version = payload.release.tag_name.trim();
  if (!version) return;
  await recordRepoVerifiedRelease(payload, {
    version,
    title: payload.release.name?.trim() || `Release ${version}`,
    content: payload.release.body ?? null,
    source: "github_release",
    externalUrl: payload.release.html_url ?? null,
    commitSha: isValidCommitSha(payload.release.target_commitish)
      ? payload.release.target_commitish.trim()
      : null,
  });
}

export async function handleDeploymentStatus(payload: DeploymentStatusPayload) {
  if (payload.deployment_status.state !== "success") return;
  const env = (
    payload.deployment_status.environment ||
    payload.deployment.environment ||
    ""
  ).toLowerCase();
  if (!env.includes("prod")) return;
  const sha = payload.deployment.sha;
  if (!isValidCommitSha(sha)) return;
  const version = `${payload.deployment.ref}-${sha.slice(0, 7)}`;
  await recordRepoVerifiedRelease(payload, {
    version,
    title: `Production deployment ${version}`,
    source: "github_deployment",
    externalUrl: payload.deployment_status.target_url ?? null,
    commitSha: sha,
  });
}

export async function handleTagPush(payload: TagPushPayload) {
  if (payload.deleted === true) return;
  if (!payload.after || isZeroSha(payload.after)) return;
  if (!payload.ref.startsWith("refs/tags/")) return;
  const version = payload.ref.slice("refs/tags/".length).trim();
  if (!version || isPrereleaseTag(version)) return;
  await recordRepoVerifiedRelease(payload, {
    version,
    title: `Release ${version}`,
    source: "github_tag",
    externalUrl: payload.compare ?? null,
    commitSha: isValidCommitSha(payload.after) ? payload.after.trim() : null,
  });
}
