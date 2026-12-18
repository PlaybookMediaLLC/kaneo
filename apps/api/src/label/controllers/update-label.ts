import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { labelTable, projectTable, taskTable } from "../../database/schema";

import { publishEvent } from "../../events";
import { notifySyncWorkspaceLabelChanged } from "../../plugins/sync/workspace-label-changed";
import {
  type LabelTransaction,
  withLabelTransaction,
} from "../with-label-transaction";

function findAffectedLabelProjects(
  tx: LabelTransaction,
  label: typeof labelTable.$inferSelect,
  id: string,
  name: string,
) {
  // Workspace labels appear in every board's choices, including unassigned
  // labels. Publish only project IDs within this workspace after commit.
  if (!label.taskId && label.workspaceId) {
    return tx
      .select({ projectId: projectTable.id })
      .from(projectTable)
      .where(eq(projectTable.workspaceId, label.workspaceId));
  }
  const workspaceId = label.workspaceId ?? "";
  const labelMatch = label.taskId
    ? eq(labelTable.id, id)
    : and(eq(labelTable.workspaceId, workspaceId), eq(labelTable.name, name));
  return tx
    .selectDistinct({ projectId: taskTable.projectId })
    .from(labelTable)
    .innerJoin(taskTable, eq(labelTable.taskId, taskTable.id))
    .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
    .where(and(labelMatch, eq(projectTable.workspaceId, workspaceId)));
}

async function updateLabel(
  id: string,
  name: string,
  color: string,
  authorizedWorkspaceId?: string,
) {
  const result = await withLabelTransaction(async (tx) => {
    const [label] = await tx
      .select()
      .from(labelTable)
      .where(eq(labelTable.id, id))
      .for("update");

    if (
      !label ||
      (authorizedWorkspaceId !== undefined &&
        label.workspaceId !== authorizedWorkspaceId)
    ) {
      throw new HTTPException(404, {
        message: "Label not found",
      });
    }

    if (label.deletionStartedAt)
      throw new HTTPException(409, {
        message: "This label is being deleted; resume its deletion instead",
      });

    const [updatedLabel] = await tx
      .update(labelTable)
      .set({
        name,
        color,
        // A task-specific rename no longer represents this workspace label.
        ...(label.taskId && label.name !== name
          ? { workspaceLabelId: null }
          : {}),
      })
      .where(and(eq(labelTable.id, id), isNull(labelTable.deletionStartedAt)))
      .returning();

    if (!updatedLabel)
      throw new HTTPException(409, { message: "This label is being deleted" });

    // If this is a workspace-level label, cascade the changes to all
    // task-level copies so existing label assignments reflect the new color/name
    if (!label.taskId && label.workspaceId) {
      await tx
        .update(labelTable)
        .set({ name, color })
        .where(
          and(
            eq(labelTable.workspaceId, label.workspaceId),
            eq(labelTable.workspaceLabelId, id),
            isNotNull(labelTable.taskId),
          ),
        );
    }

    const projects = await findAffectedLabelProjects(tx, label, id, name);
    return { updatedLabel, projects, original: label };
  });
  for (const { projectId } of result.projects) {
    await publishEvent("project.updated", { projectId });
  }
  if (!result.original.taskId && result.original.workspaceId)
    await publishEvent("workspace.labels_updated", {
      workspaceId: result.original.workspaceId,
    });
  if (result.original.name !== name) {
    if (!result.original.taskId && result.original.workspaceId)
      await notifySyncWorkspaceLabelChanged(result.original.workspaceId, id, {
        publishProjectUpdates: false,
      });
    else if (result.original.taskId)
      for (const { projectId } of result.projects)
        await publishEvent("task.labels_updated", {
          projectId,
          taskId: result.original.taskId,
        });
  }
  return result.updatedLabel;
}

export default updateLabel;
