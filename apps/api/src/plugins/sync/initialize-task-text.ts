import db from "../../database";
import { and, eq } from "drizzle-orm";
import { externalLinkTable } from "../../database/schema";
import { linkedTaskScope } from "../github/services/integration-task-scope";
import { updateExternalLink } from "../github/services/link-manager";
import { syncLatestTaskValue } from "../github/services/sync-latest-task-value";
import { UnavailableGithubIssue } from "../github/services/sync-restored-issue";
import { withIntegrationLink } from "../github/services/with-integration-link";
import { parseLinkMetadata } from "../github/utils/parse-link-metadata";
import type { PluginContext, TaskCreatedEvent } from "../types";
import { canSyncTask } from "./eligibility";
import { providerIssue, UnsafeProviderIssue } from "./provider-issue";

type TextBaseline = { title: string | null; description: string | null };
type RemoteIssueText = Awaited<
  ReturnType<Awaited<ReturnType<typeof providerIssue>>["read"]>
>;

async function loadTaskTextSyncScope(
  taskId: string,
  context: PluginContext,
  linkId: string,
) {
  const task = await db.query.taskTable.findFirst({
    where: linkedTaskScope(taskId, context.projectId),
  });
  if (!task) throw new Error("Task sync scope changed");
  const stored = await db.query.externalLinkTable.findFirst({
    where: and(
      eq(externalLinkTable.id, linkId),
      eq(externalLinkTable.taskId, taskId),
      eq(externalLinkTable.integrationId, context.integrationId),
    ),
    columns: { metadata: true, externalId: true },
  });
  if (!stored) throw new Error("Issue sync scope changed");
  return { task, stored };
}

async function pauseLinkIfUnchanged(
  context: PluginContext,
  target: {
    taskId: string;
    linkId: string;
    stored: { externalId: string; metadata: string | null };
  },
  binding: { type: string; config: string },
) {
  await withIntegrationLink(
    { id: target.linkId, taskId: target.taskId },
    { id: context.integrationId, projectId: context.projectId },
    async (tx, _afterCommit, locked) => {
      if (
        locked.externalId !== target.stored.externalId ||
        locked.metadata !== target.stored.metadata
      )
        return;
      await updateExternalLink(
        target.linkId,
        { metadata: { syncFilterPaused: true } },
        tx,
      );
    },
    binding,
  );
}

async function readRemoteIssueForRetry(
  context: PluginContext,
  taskId: string,
  linkId: string,
  stored: { externalId: string; metadata: string | null },
): Promise<RemoteIssueText | undefined> {
  const retry = context.expectedIssueReceipt?.initialization;
  if (!retry) return undefined;
  const binding = {
    type: retry.type,
    config: JSON.stringify(context.config),
  };
  const issue = await providerIssue(
    binding,
    { taskId, externalId: stored.externalId },
    true,
  );
  try {
    return await issue.read();
  } catch (error) {
    // Only a verified mismatch warrants pausing. A 404 may mean lost access.
    if (
      error instanceof UnavailableGithubIssue ||
      error instanceof UnsafeProviderIssue
    )
      await pauseLinkIfUnchanged(context, { taskId, linkId, stored }, binding);
    throw error;
  }
}

function shouldSkipInitialField(
  field: "title" | "description",
  baseline: string | null | undefined,
  currentValue: string,
  remote?: RemoteIssueText,
) {
  if (baseline === null || baseline === currentValue) return true;
  // Whitespace-only descriptions are sent as a footer with no body.
  const sentValue =
    field === "description" && baseline?.trim() === "" ? "" : baseline;
  return Boolean(remote && remote[field] !== sentValue);
}

async function syncInitialTaskField(params: {
  field: "title" | "description";
  taskId: string;
  context: PluginContext;
  linkId: string;
  previous?: TextBaseline;
  values: { title: string; description: string };
  remote?: RemoteIssueText;
  send: (
    field: "title" | "description",
    value: string,
  ) => Promise<string | undefined>;
}) {
  const { field, taskId, context, linkId, previous, values, remote, send } =
    params;
  if (shouldSkipInitialField(field, previous?.[field], values[field], remote))
    return;
  const sent = await syncLatestTaskValue(
    taskId,
    context.projectId,
    { id: linkId, integrationId: context.integrationId },
    field,
    values[field],
    (value) => send(field, value),
    undefined,
    { config: JSON.stringify(context.config) },
  );
  if (!sent) throw new Error("Issue text needs retry");
  // A later description failure must not replay an accepted title over a
  // provider edit. Keep any unproven description explicitly skipped.
  if (
    field === "title" &&
    previous?.description !== null &&
    previous?.description !== values.description
  )
    await updateExternalLink(linkId, {
      metadata: { syncInitializedText: { ...previous, title: values.title } },
    });
}

async function finalizeInitializedTaskEvent(
  event: TaskCreatedEvent,
  context: PluginContext,
  linkId: string,
  values: { title: string; description: string },
) {
  if (
    !(await canSyncTask(
      event.taskId,
      context.integrationId,
      undefined,
      JSON.stringify(context.config),
    ))
  )
    throw new Error("Issue sync scope changed");
  await updateExternalLink(linkId, {
    metadata: { syncInitializedText: values },
  });
  const current = await db.query.taskTable.findFirst({
    where: linkedTaskScope(event.taskId, context.projectId),
  });
  if (!current || current.number === null)
    throw new Error("Task sync scope changed");
  return {
    ...event,
    title: current.title,
    description: current.description,
    priority: current.priority,
    status: current.status,
    userId: current.userId ?? "",
    number: current.number,
  };
}

export async function initializeTaskText(
  event: TaskCreatedEvent,
  context: PluginContext,
  link: { id: string; metadata?: string | null },
  send: (
    field: "title" | "description",
    value: string,
  ) => Promise<string | undefined>,
) {
  const { task, stored } = await loadTaskTextSyncScope(
    event.taskId,
    context,
    link.id,
  );
  const progress = parseLinkMetadata<{
    syncInitializedText?: TextBaseline;
    syncCreatedText?: TextBaseline;
  }>(stored.metadata, {
    externalLinkId: link.id,
    source: "sync_initialization",
  });
  const previous = progress.syncInitializedText ?? progress.syncCreatedText;
  const values = { title: task.title, description: task.description ?? "" };
  const remote = await readRemoteIssueForRetry(
    context,
    task.id,
    link.id,
    stored,
  );
  for (const field of ["title", "description"] as const) {
    await syncInitialTaskField({
      field,
      taskId: task.id,
      context,
      linkId: link.id,
      previous,
      values,
      remote,
      send,
    });
  }
  return finalizeInitializedTaskEvent(event, context, link.id, values);
}
