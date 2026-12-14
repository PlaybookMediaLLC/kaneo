import type { Octokit } from "octokit";
import db from "../../../database";
import { isStateSyncPaused } from "../../sync/state-sync-paused";
import type { PluginContext } from "../../types";
import type { GitHubConfig } from "../config";
import { linkedTaskScope } from "./integration-task-scope";
import { reconcileIssueState } from "./reconcile-issue-state";
import { updateIssueRestore, type RestoreAttempt } from "./restore-issue-job";
import { syncLatestTaskValue } from "./sync-latest-task-value";
import { isTaskInFinalState } from "./task-service";

export class UnavailableGithubIssue extends Error {
  constructor() {
    super("Cannot verify the original GitHub issue");
  }
}

function matchesOriginalGithubIssue(
  data: {
    pull_request?: unknown;
    number: number;
    repository?: { id?: number } | null;
    repository_url?: string;
    html_url?: string;
    state: string;
  },
  config: GitHubConfig,
  number: number,
): boolean {
  if (data.pull_request || data.number !== number) return false;
  if (data.state !== "open" && data.state !== "closed") return false;
  if (
    data.repository?.id !== undefined &&
    data.repository.id !== config.repositoryId
  )
    return false;
  const repository =
    `${config.repositoryOwner}/${config.repositoryName}`.toLowerCase();
  if (
    data.repository_url &&
    data.repository_url.toLowerCase() !==
      `https://api.github.com/repos/${repository}`
  )
    return false;
  if (
    data.html_url &&
    data.html_url.toLowerCase() !==
      `https://github.com/${repository}/issues/${number}`
  )
    return false;
  return true;
}

export async function getOriginalGithubIssue(
  octokit: Octokit,
  config: GitHubConfig,
  number: number,
) {
  if (!Number.isSafeInteger(number) || number <= 0)
    throw new UnavailableGithubIssue();
  const { data } = await octokit.rest.issues.get({
    owner: config.repositoryOwner,
    repo: config.repositoryName,
    issue_number: number,
    request: { timeout: 10_000 },
  });
  if (!matchesOriginalGithubIssue(data, config, number))
    throw new UnavailableGithubIssue();
  return data;
}

// Returning to a repository must not overwrite edits made to the issue while
// the task was away. Only the destination workflow's state and status follow it.
export async function syncRestoredIssue(
  taskId: string,
  context: PluginContext,
  restore: RestoreAttempt,
  octokit: Octokit,
) {
  const { link } = restore;
  const config = context.config as GitHubConfig;
  const params = {
    owner: config.repositoryOwner,
    repo: config.repositoryName,
    issue_number: Number(link.externalId),
    request: { timeout: 10_000 },
  };
  const readState = async () =>
    (await getOriginalGithubIssue(octokit, config, params.issue_number)).state;
  const state = await readState();
  if ((await updateIssueRestore(restore, "verified")) !== true) return false;
  const task = await db.query.taskTable.findFirst({
    where: linkedTaskScope(taskId, context.projectId),
  });
  if (!task) return false;
  if (isStateSyncPaused(task.status)) return true;
  const target = (await isTaskInFinalState(task)) ? "closed" : "open";
  const binding = {
    type: "github",
    config: JSON.stringify(config),
    requireCurrentState: true,
    restore,
  };
  // Re-closing a GitHub issue can replace the original close reason.
  if (state === target)
    return reconcileIssueState(
      { id: link.id, taskId },
      { id: context.integrationId, projectId: context.projectId },
      target,
      binding,
      restore,
    );
  return syncLatestTaskValue(
    taskId,
    context.projectId,
    { id: link.id, integrationId: context.integrationId },
    "state",
    target,
    async (value) =>
      (
        await octokit.rest.issues.update({
          ...params,
          state: value === "closed" ? "closed" : "open",
        })
      ).data.updated_at,
    readState,
    binding,
  );
}
