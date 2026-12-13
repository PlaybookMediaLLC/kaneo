import { and, eq } from "drizzle-orm";
import type { Octokit } from "octokit";
import db from "../../../database";
import {
  integrationTable,
  projectTable,
  taskTable,
} from "../../../database/schema";
import { withSyncLease } from "../../sync/lease";
import { type GitHubConfig, hasVerifiedGitHubBinding } from "../config";
import {
  createExternalLink,
  findExternalLinkByTaskAndType,
} from "../services/link-manager";
import { formatIssueBody, formatIssueTitle } from "../utils/format";
import { getVerifiedInstallationOctokit } from "../utils/github-app";
import { scrubBriefPii } from "../../../quills/agent-intake/brief";
import { addLabelsToIssue, removeLabel } from "../utils/labels";

export type AgentIntakeOctokitFactory = (
  config: GitHubConfig,
) => Promise<Octokit>;

let octokitFactoryOverride: AgentIntakeOctokitFactory | null = null;

/** Test hook to inject an Octokit pointed at a local loopback HTTP server. */
export function setAgentIntakeOctokitFactory(
  factory: AgentIntakeOctokitFactory | null,
) {
  octokitFactoryOverride = factory;
}

async function resolveOctokit(config: GitHubConfig): Promise<Octokit> {
  if (octokitFactoryOverride) return octokitFactoryOverride(config);
  return getVerifiedInstallationOctokit(config, true);
}

export interface ProjectGithubIntegration {
  integrationId: string;
  config: GitHubConfig;
  verified: boolean;
}

export async function loadProjectGithubIntegration(
  workspaceId: string,
  projectId: string,
): Promise<ProjectGithubIntegration | null> {
  const [row] = await db
    .select({
      id: integrationTable.id,
      config: integrationTable.config,
    })
    .from(integrationTable)
    .innerJoin(projectTable, eq(projectTable.id, integrationTable.projectId))
    .where(
      and(
        eq(projectTable.workspaceId, workspaceId),
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "github"),
        eq(integrationTable.isActive, true),
      ),
    )
    .limit(1);
  if (!row) return null;
  try {
    const config = JSON.parse(row.config) as GitHubConfig;
    return {
      integrationId: row.id,
      config,
      verified: hasVerifiedGitHubBinding(config),
    };
  } catch {
    return null;
  }
}

export interface AgentIntakeTaskSnapshot {
  id: string;
  title: string;
  description: string | null;
  number: number | null;
  projectId: string;
  projectSlug: string;
  github: ProjectGithubIntegration | null;
}

export async function loadTaskForAgentIntake(
  workspaceId: string,
  taskId: string,
): Promise<AgentIntakeTaskSnapshot | null> {
  const [row] = await db
    .select({
      id: taskTable.id,
      title: taskTable.title,
      description: taskTable.description,
      number: taskTable.number,
      projectId: taskTable.projectId,
      projectSlug: projectTable.slug,
    })
    .from(taskTable)
    .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
    .where(
      and(eq(taskTable.id, taskId), eq(projectTable.workspaceId, workspaceId)),
    )
    .limit(1);
  if (!row) return null;
  const github = await loadProjectGithubIntegration(workspaceId, row.projectId);
  return { ...row, github };
}

function getHttpStatus(error: unknown): number | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number"
  ) {
    return (error as { status: number }).status;
  }
  return null;
}

export interface DispatchAgentIntakeInput {
  integrationId: string;
  config: GitHubConfig;
  taskId: string;
  taskTitle: string;
  taskDescription: string | null;
  intakeLabel: string;
  intakeAssignee: string | null;
  brief: string;
}

export interface DispatchAgentIntakeResult {
  issueNumber: number;
  issueUrl: string;
  reusedExistingIssue: boolean;
  assigneeWarning: string | null;
}

async function ensureTaskGitHubIssue(
  octokit: Octokit,
  input: DispatchAgentIntakeInput,
): Promise<{
  issueNumber: number;
  issueUrl: string;
  reusedExistingIssue: boolean;
}> {
  const existing = await findExternalLinkByTaskAndType(
    input.taskId,
    input.integrationId,
    "issue",
  );
  if (existing) {
    return {
      issueNumber: Number(existing.externalId),
      issueUrl: existing.url,
      reusedExistingIssue: true,
    };
  }
  const { repositoryOwner: owner, repositoryName: repo } = input.config;
  const safeTitle = scrubBriefPii(input.taskTitle);
  const safeDescription = input.taskDescription
    ? scrubBriefPii(input.taskDescription)
    : null;
  const created = await octokit.rest.issues.create({
    owner,
    repo,
    title: formatIssueTitle(safeTitle),
    body: formatIssueBody(safeDescription, input.taskId),
  });
  await db.transaction((tx) =>
    createExternalLink(
      {
        taskId: input.taskId,
        integrationId: input.integrationId,
        resourceType: "issue",
        externalId: String(created.data.number),
        url: created.data.html_url,
        title: created.data.title,
        metadata: {
          state: created.data.state,
          createdFrom: "kaneo",
          syncFieldLabels: [],
        },
      },
      tx,
    ),
  );
  return {
    issueNumber: created.data.number,
    issueUrl: created.data.html_url,
    reusedExistingIssue: false,
  };
}

/**
 * Reuses an existing synced GitHub issue (or creates one under the same `sync-create` lease),
 * applies the configured intake label + optional assignee (handling 422 gracefully), and posts
 * the PII-scrubbed founder-approved brief as a GitHub App `[bot]` comment.
 */
export async function dispatchGitHubAgentIntake(
  input: DispatchAgentIntakeInput,
): Promise<DispatchAgentIntakeResult> {
  const octokit = await resolveOctokit(input.config);
  const { repositoryOwner: owner, repositoryName: repo } = input.config;

  return withSyncLease(
    `sync-create:${input.integrationId}:${input.taskId}`,
    async () => {
      const issue = await ensureTaskGitHubIssue(octokit, input);
      await addLabelsToIssue(
        octokit,
        owner,
        repo,
        issue.issueNumber,
        [input.intakeLabel],
        true,
      );

      let assigneeWarning: string | null = null;
      if (input.intakeAssignee) {
        try {
          await octokit.rest.issues.addAssignees({
            owner,
            repo,
            issue_number: issue.issueNumber,
            assignees: [input.intakeAssignee],
          });
        } catch (error) {
          if (getHttpStatus(error) === 422) {
            assigneeWarning = `GitHub could not assign @${input.intakeAssignee} to issue #${issue.issueNumber}`;
          } else {
            throw error;
          }
        }
      }

      await octokit.rest.issues.createComment({
        owner,
        repo,
        issue_number: issue.issueNumber,
        body: input.brief,
      });

      return { ...issue, assigneeWarning };
    },
  );
}

/** Removes the intake label and assignee from GitHub so external runners stop tracking it. */
export async function cancelGitHubAgentIntake(input: {
  config: GitHubConfig;
  issueNumber: number;
  intakeLabel: string;
  intakeAssignee: string | null;
}): Promise<void> {
  const octokit = await resolveOctokit(input.config);
  const { repositoryOwner: owner, repositoryName: repo } = input.config;
  await removeLabel(octokit, owner, repo, input.issueNumber, input.intakeLabel);
  if (input.intakeAssignee) {
    try {
      await octokit.rest.issues.removeAssignees({
        owner,
        repo,
        issue_number: input.issueNumber,
        assignees: [input.intakeAssignee],
      });
    } catch (error) {
      const status = getHttpStatus(error);
      if (status !== 404 && status !== 422) throw error;
    }
  }
}
