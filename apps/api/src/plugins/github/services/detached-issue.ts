import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../../database";
import {
  detachedGithubIssueTable,
  externalLinkTable,
  integrationTable,
  projectTable,
  taskTable,
} from "../../../database/schema";
import { activeIntegrationCondition } from "../../active-integration-condition";
import { canSyncTask } from "../../sync/eligibility";
import { lockIssueCreationForMove } from "../../sync/lease";
import { isSyncPaused } from "../../sync/rules";
import { sameConfig } from "../../sync/same-config";
import type { PluginContext } from "../../types";
import { type GitHubConfig, hasVerifiedGitHubBinding } from "../config";
import { parseLinkMetadata } from "../utils/parse-link-metadata";
import { issueEditScope } from "../utils/deferred-issue-edit";
import { queueGithubMove } from "./queue-github-move";
import { createExternalLink, findExternalLink } from "./link-manager";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type DetachedIssueInsert = typeof detachedGithubIssueTable.$inferInsert;
type DetachedIssueRow = typeof detachedGithubIssueTable.$inferSelect;
type ExternalLinkRow = typeof externalLinkTable.$inferSelect;

function isPositiveIntegerString(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[1-9]\d*$/.test(value) &&
    Number.isSafeInteger(Number(value))
  );
}

function parseVerifiedGitHubConfig(rawConfig: string): GitHubConfig | null {
  try {
    const config = JSON.parse(rawConfig) as GitHubConfig;
    return hasVerifiedGitHubBinding(config) ? config : null;
  } catch {
    return null;
  }
}

function toDetachedIssueRow(
  taskId: string,
  link: ExternalLinkRow,
  configuredRepositoryId: string,
): DetachedIssueInsert | null {
  if (!isPositiveIntegerString(link.externalId)) return null;
  const { createdFrom, syncRestoreRepositoryId, syncRestored } =
    parseLinkMetadata<{
      createdFrom: string;
      syncRestoreRepositoryId: unknown;
      syncRestored: boolean;
    }>(link.metadata, {
      externalLinkId: link.id,
      source: "task_move",
    });
  // A reconfigured integration cannot prove the identity of a restored link.
  const repositoryId =
    syncRestored === true ? syncRestoreRepositoryId : configuredRepositoryId;
  if (!isPositiveIntegerString(repositoryId)) return null;
  // Keep only the identity and pause state. A previous project's issue text,
  // comments, tokens and outbound jobs must never travel with the task.
  return {
    taskId,
    repositoryId,
    issueNumber: link.externalId,
    createdFrom:
      createdFrom && ["kaneo", "github", "github-import"].includes(createdFrom)
        ? createdFrom
        : null,
    paused:
      repositoryId !== configuredRepositoryId || isSyncPaused(link.metadata),
  };
}

export async function prepareGithubMove(
  tx: Transaction,
  taskId: string,
  sourceId: string,
  destinationId: string,
) {
  // Imports lock the integration before allocating a task number. Lock both
  // ends in a stable order so opposite moves follow the same order too.
  const bindings = await tx
    .select()
    .from(integrationTable)
    .where(
      and(
        eq(integrationTable.type, "github"),
        inArray(integrationTable.projectId, [sourceId, destinationId]),
      ),
    )
    .orderBy(integrationTable.id)
    .for("update");
  const destination = bindings.find((row) => row.projectId === destinationId);
  await queueGithubMove(tx, taskId, destinationId, destination?.id);
  const source = bindings.find((row) => row.projectId === sourceId);
  if (!source) return;
  if (!(await lockIssueCreationForMove(tx, source.id, taskId)))
    throw new HTTPException(409, {
      message: "GitHub is synchronizing this task. Retry the move shortly.",
    });

  const config = parseVerifiedGitHubConfig(source.config);
  if (!config) return;
  const links = await tx
    .select()
    .from(externalLinkTable)
    .where(
      and(
        eq(externalLinkTable.taskId, taskId),
        eq(externalLinkTable.integrationId, source.id),
        eq(externalLinkTable.resourceType, "issue"),
      ),
    );
  const configuredRepositoryId = String(config.repositoryId);
  const rows = links
    .map((link) => toDetachedIssueRow(taskId, link, configuredRepositoryId))
    .filter((row): row is DetachedIssueInsert => row !== null);
  if (rows.length > 0) {
    await tx
      .insert(detachedGithubIssueTable)
      .values(rows)
      .onConflictDoNothing();
  }
}

export async function isDetachedGithubIssue(
  tx: Transaction,
  workspaceId: string,
  repositoryId: number,
  issueNumber: number,
) {
  // Derive the workspace from the task so a project transfer cannot leave a
  // stale reservation in the old workspace or hide an unrelated tenant's issue.
  const [reservation] = await tx
    .select({ taskId: taskTable.id })
    .from(detachedGithubIssueTable)
    .innerJoin(taskTable, eq(taskTable.id, detachedGithubIssueTable.taskId))
    .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
    .where(
      and(
        eq(projectTable.workspaceId, workspaceId),
        eq(detachedGithubIssueTable.repositoryId, String(repositoryId)),
        eq(detachedGithubIssueTable.issueNumber, String(issueNumber)),
      ),
    )
    .limit(1);
  return !!reservation;
}

export function detachedGithubTask(repositoryId: number) {
  return sql<boolean>`exists (
    select 1 from ${detachedGithubIssueTable} history
    where history.task_id = ${taskTable.id} and history.repository_id = ${String(repositoryId)}
  )`;
}

function buildRestoredIssueMetadata(
  issue: DetachedIssueRow,
  config: GitHubConfig,
  binding: typeof integrationTable.$inferSelect,
) {
  return {
    createdFrom: issue.createdFrom,
    syncFilterPaused: issue.paused,
    syncInitializationPending: !issue.paused,
    syncRestored: true,
    syncRestoreRepositoryId: String(config.repositoryId),
    // Commit the retry with the link before the first provider call. The
    // existing bounded worker can then finish even if this process exits.
    ...(issue.paused
      ? {}
      : {
          deferredIssueEdit: {
            id: randomUUID(),
            fields: [],
            repairFields: ["state"],
            scope: issueEditScope(binding),
          },
        }),
  };
}

async function restoreGithubIssueInTx(
  tx: Transaction,
  params: {
    taskId: string;
    context: PluginContext;
    config: GitHubConfig;
    issue: DetachedIssueRow;
    where: ReturnType<typeof and>;
  },
) {
  const { taskId, context, config, issue, where } = params;
  const [binding] = await tx
    .select()
    .from(integrationTable)
    .where(
      and(
        eq(integrationTable.id, context.integrationId),
        eq(integrationTable.projectId, context.projectId),
        eq(integrationTable.type, "github"),
        activeIntegrationCondition(),
      ),
    )
    .for("update");
  if (
    !binding ||
    !sameConfig(binding.config, JSON.stringify(config)) ||
    !(await canSyncTask(taskId, binding.id, tx, binding.config)) ||
    (await findExternalLink(binding.id, "issue", issue.issueNumber, tx))
  )
    return null;
  const metadata = buildRestoredIssueMetadata(issue, config, binding);
  const link = await createExternalLink(
    {
      taskId,
      integrationId: binding.id,
      resourceType: "issue",
      externalId: issue.issueNumber,
      url: `https://github.com/${encodeURIComponent(config.repositoryOwner)}/${encodeURIComponent(config.repositoryName)}/issues/${issue.issueNumber}`,
      metadata,
    },
    tx,
  );
  await tx.delete(detachedGithubIssueTable).where(where);
  return {
    ...link,
    externalId: issue.issueNumber,
    metadata: JSON.stringify(metadata),
  };
}

// Undefined means this task needs a new issue. Null means its old issue is
// ambiguous or already claimed, so creating a replacement would be unsafe.
export async function restoreGithubIssue(
  taskId: string,
  context: PluginContext,
) {
  const config = context.config as GitHubConfig;
  if (!hasVerifiedGitHubBinding(config)) return null;
  const where = and(
    eq(detachedGithubIssueTable.taskId, taskId),
    eq(detachedGithubIssueTable.repositoryId, String(config.repositoryId)),
  );
  const history = await db
    .select()
    .from(detachedGithubIssueTable)
    .where(where)
    .limit(2);
  if (!history.length) return;
  const [issue] = history;
  if (!issue || history.length !== 1) return null;
  return db.transaction((tx) =>
    restoreGithubIssueInTx(tx, { taskId, context, config, issue, where }),
  );
}
