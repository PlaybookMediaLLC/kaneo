import createComment from "../../activity/controllers/create-comment";
import createTask from "../../task/controllers/create-task";
import deleteTask from "../../task/controllers/delete-task";
import updateTaskStatus from "../../task/controllers/update-task-status";

// The only module through which Quills writes Kaneo records (RFC 0005, section 1.1). Each function calls
// Kaneo's own exported controller as the acting teammate, so Kaneo keeps its numbers, positions, events and
// notifications. The caller checks the teammate's permissions first (platform-reads#taskTarget); these
// controllers check no permission themselves. A changed controller signature fails the typecheck here.

/** Creates a Kaneo task as `userId` in the column `status` (a slug that taskTarget returned). */
export async function createKaneoTask(input: {
  userId: string;
  projectId: string;
  status: string;
  title: string;
  description: string;
  priority: string;
  assigneeId?: string;
  dueDate?: Date;
}) {
  const task = await createTask({
    projectId: input.projectId,
    currentUserId: input.userId,
    userId: input.assigneeId,
    title: input.title,
    status: input.status,
    description: input.description,
    priority: input.priority,
    dueDate: input.dueDate,
  });
  return { id: task.id, projectId: task.projectId };
}

/** Adds a comment to a Kaneo task as `userId`. */
export async function commentOnKaneoTask(
  taskId: string,
  userId: string,
  content: string,
) {
  await createComment(taskId, userId, content);
}

/** Updates a Kaneo task's column status as `userId`, tagging `sourceOrigin` for echo suppression (#297). */
export async function updateKaneoTaskStatus(input: {
  taskId: string;
  userId: string;
  status: string;
  sourceOrigin: string;
}) {
  const updated = await updateTaskStatus({
    id: input.taskId,
    status: input.status,
    currentUserId: input.userId,
    sourceOrigin: input.sourceOrigin,
  });
  return {
    id: updated.id,
    projectId: updated.projectId,
    status: updated.status,
    columnId: updated.columnId,
    statusRevision: BigInt(updated.statusRevision ?? 0),
  };
}

/**
 * Deletes a task that this request created as `userId`, when the request's own link write failed. Quills
 * never deletes other Kaneo work (RFC 0005, decision 3).
 */
export async function deleteKaneoTask(taskId: string, userId: string) {
  await deleteTask(taskId, userId);
}

export {
  cancelGitHubAgentIntake,
  dispatchGitHubAgentIntake,
  loadProjectGithubIntegration,
  loadTaskForAgentIntake,
  type AgentIntakeTaskSnapshot,
  type ProjectGithubIntegration,
} from "../../plugins/github/services/agent-intake-github";
export { revokeItemShare } from "../../ws";

import { HTTPException } from "hono/http-exception";
import { assertPublicDestination } from "../../utils/assert-public-destination";
import { DestinationLookupError } from "../../utils/destination-lookup-error";

/** Verify an SMTP hostname does not resolve via DNS to private, loopback, or metadata IPs. */
export async function verifySmtpHostPublicDns(host: string): Promise<void> {
  const bracketed =
    host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;
  try {
    await assertPublicDestination(`https://${bracketed}`, "SMTP");
  } catch (error) {
    if (error instanceof DestinationLookupError) return;
    throw new HTTPException(400, {
      message:
        "SMTP host cannot resolve to private, loopback, or metadata IP ranges.",
    });
  }
}
