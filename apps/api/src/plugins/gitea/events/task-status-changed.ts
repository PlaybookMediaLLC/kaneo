import { syncTaskFieldLabels } from "../../sync/sync-task-field-labels";
import { canSyncTask } from "../../sync/eligibility";
import { syncLatestTaskValue } from "../../github/services/sync-latest-task-value";
import { resolveIssueStateChange } from "../../sync/issue-state-change";
import { findExternalLinksByTask } from "../../github/services/link-manager";
import type { PluginContext, TaskStatusChangedEvent } from "../../types";
import type { GiteaConfig } from "../config";
import { createGiteaClient } from "../utils/gitea-api";
import { addLabelsToIssueGitea, removeLabelGitea } from "../utils/labels";

export async function handleTaskStatusChanged(
  event: TaskStatusChangedEvent,
  context: PluginContext,
): Promise<void> {
  if (event.sourceIntegrationId === context.integrationId) return;
  if (
    !(await canSyncTask(
      event.taskId,
      context.integrationId,
      undefined,
      JSON.stringify(context.config),
    ))
  )
    return;

  const config = context.config as GiteaConfig;
  if (!config.baseUrl || !config.accessToken) {
    return;
  }

  const { repositoryOwner, repositoryName } = config;

  try {
    const links = await findExternalLinksByTask(event.taskId);
    const issueLink = links.find(
      (link) =>
        link.integrationId === context.integrationId &&
        link.resourceType === "issue",
    );

    if (!issueLink) {
      return;
    }
    const client = createGiteaClient(config);
    const issueNumber = Number.parseInt(issueLink.externalId, 10);

    const currentValue = await syncTaskFieldLabels(
      event.taskId,
      context,
      issueLink,
      "gitea",
      "status",
      async ({ add, remove }, write) => {
        for (const name of remove)
          await removeLabelGitea(config, issueNumber, name, write, true);
        if (add.length)
          await addLabelsToIssueGitea(config, issueNumber, add, true, write);
      },
    );
    if (currentValue === undefined) return;
    const change = await resolveIssueStateChange(
      event.projectId,
      event.oldStatus,
      currentValue,
    );
    if (!change) return;
    const target = change === "close" ? "closed" : "open";
    const readState = async () =>
      (await client.getIssue(repositoryOwner, repositoryName, issueNumber))
        .state ?? "open";
    // Skip the write when the issue is already in that state.
    // A failed read falls through to the write, as before.
    if ((await readState().catch(() => undefined)) === target) return;
    await syncLatestTaskValue(
      event.taskId,
      event.projectId,
      issueLink,
      "state",
      target,
      async (value) => {
        const response = await client.updateIssue(
          repositoryOwner,
          repositoryName,
          issueNumber,
          { state: value === "closed" ? "closed" : "open" },
        );
        const updatedAt = response?.updated_at;
        if (updatedAt) {
          try {
            const { default: platformDb } = await import("../../../database");
            const { projectTable } = await import("../../../database/schema");
            const { eq } = await import("drizzle-orm");
            const [proj] = await platformDb
              .select({ workspaceId: projectTable.workspaceId })
              .from(projectTable)
              .where(eq(projectTable.id, event.projectId))
              .limit(1);
            if (proj?.workspaceId) {
              const { recordExternalOutboundSync } =
                await import("../../sync/record-external-outbound");
              await recordExternalOutboundSync({
                workspaceId: proj.workspaceId,
                providerType: "gitea",
                externalId: `${repositoryOwner}/${repositoryName}#${issueNumber}`,
                entityVersion: updatedAt,
                origin: `gitea:${repositoryOwner}/${repositoryName}#${issueNumber}`,
                taskId: event.taskId,
                toStatus: value,
              });
            }
          } catch (recordError) {
            console.error(
              "Failed to record Gitea outbound sync ledger entry:",
              recordError,
            );
          }
        }
        return updatedAt;
      },
      readState,
      { type: "gitea", config: JSON.stringify(config) },
    );
  } catch (error) {
    console.error("Failed to update Gitea issue status:", error);
  }
}
