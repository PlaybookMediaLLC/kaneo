import { dueDateActivity } from "./task-activities";
import type { DbOrTx } from "../../project-access/db-or-tx";
import { eq } from "drizzle-orm";
import createActivities from "../../activity/controllers/create-activities";
import type { ExternalActor } from "../../activity/external-actor";
import db from "../../database";
import {
  activityTable,
  taskReminderSentTable,
  taskTable,
  userTable,
} from "../../database/schema";
import { publishEvent } from "../../events";
import { scheduleOrphanedAssetCleanup } from "../../storage/cleanup-assets";
import { getSubtaskParentProjects } from "../get-subtask-parent-projects";
import { notifyDescriptionMentions } from "../notify-description-mentions";

type Task = typeof taskTable.$inferSelect;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Changes = Partial<
  Pick<
    Task,
    "title" | "status" | "priority" | "description" | "userId" | "dueDate"
  >
>;
export type TaskBefore = Pick<
  Task,
  "id" | "projectId" | "title" | "status" | "priority" | "userId" | "dueDate"
> & {
  description?: string | null;
  columnId?: string | null;
  statusRevision?: number;
};

async function assigneeActivity(
  tx: DbOrTx,
  taskId: string,
  assigneeId: string | null,
  userId?: string,
  assigneeName?: string | null,
) {
  const common = { taskId, userId: userId ?? null, content: null };
  if (!assigneeId) return { ...common, type: "unassigned", eventData: {} };
  let name = assigneeName;
  if (name === undefined) {
    const [assignee] = await tx
      .select({ name: userTable.name })
      .from(userTable)
      .where(eq(userTable.id, assigneeId))
      .limit(1);
    name = assignee?.name;
  }
  return {
    ...common,
    type: "assignee_changed",
    eventData: {
      newAssigneeId: assigneeId,
      newAssignee: name ?? undefined,
      isSelfAssigned: userId === assigneeId,
    },
  };
}

function buildFieldChangeActivities(
  before: TaskBefore,
  changes: Changes,
  userId?: string,
  externalActor?: ExternalActor,
): Array<typeof activityTable.$inferInsert> {
  const activities: Array<typeof activityTable.$inferInsert> = [];
  const common = { taskId: before.id, userId: userId ?? null, content: null };
  if (changes.title !== undefined && before.title !== changes.title) {
    activities.push({
      ...common,
      type: "title_changed",
      eventData: { oldTitle: before.title, newTitle: changes.title },
    });
  }
  if (changes.status !== undefined && before.status !== changes.status) {
    const actor = userId ? undefined : externalActor;
    activities.push({
      taskId: before.id,
      type: "status_changed",
      userId: userId ?? null,
      externalUserName: actor?.name,
      externalUserAvatar: actor?.avatar,
      externalSource: actor?.source,
      content: null,
      eventData: { oldStatus: before.status, newStatus: changes.status },
    });
  }
  if (changes.priority !== undefined && before.priority !== changes.priority) {
    activities.push({
      ...common,
      type: "priority_changed",
      eventData: {
        oldPriority: before.priority,
        newPriority: changes.priority,
      },
    });
  }
  return activities;
}

export async function recordTaskMutation(
  tx: Transaction,
  before: TaskBefore,
  changes: Changes,
  userId?: string,
  options?: { assigneeName?: string | null; externalActor?: ExternalActor },
) {
  if (
    changes.description !== undefined &&
    changes.description !== before.description
  ) {
    await scheduleOrphanedAssetCleanup(
      tx,
      before.id,
      before.description,
      changes.description,
    );
  }

  const activities = buildFieldChangeActivities(
    before,
    changes,
    userId,
    options?.externalActor,
  );
  if (changes.userId !== undefined && before.userId !== changes.userId) {
    activities.push(
      await assigneeActivity(
        tx,
        before.id,
        changes.userId,
        userId,
        options?.assigneeName,
      ),
    );
  }
  if (changes.dueDate !== undefined) {
    const dates = dueDateActivity(before, changes.dueDate, userId);
    if (dates.length) {
      activities.push(...dates);
      await tx
        .delete(taskReminderSentTable)
        .where(eq(taskReminderSentTable.taskId, before.id));
    }
  }
  await createActivities(activities, tx);
}

export async function publishTaskMutation(
  before: Partial<TaskBefore>,
  after: Pick<TaskBefore, "id" | "projectId" | "title"> & Partial<TaskBefore>,
  userId: string | undefined,
  options: {
    workspaceId: string;
    skipSubtaskParentRefresh?: boolean;
    skipRelationRefresh?: boolean;
    fields?: Array<keyof Changes>;
    assigneeName?: string | null;
    sourceIntegrationId?: string;
    sourceOrigin?: string;
  },
) {
  const changed = (field: keyof Changes) =>
    (!options.fields || options.fields.includes(field)) &&
    before[field] !== after[field];
  const common = {
    taskId: after.id,
    projectId: after.projectId,
    workspaceId: options.workspaceId,
    userId,
    title: after.title,
    ...(options.sourceIntegrationId
      ? { sourceIntegrationId: options.sourceIntegrationId }
      : {}),
    ...(options.sourceOrigin ? { sourceOrigin: options.sourceOrigin } : {}),
  };
  if (changed("status")) {
    await publishEvent("task.status_changed", {
      ...common,
      oldStatus: before.status,
      newStatus: after.status,
      assigneeId: after.userId,
      ...(after.statusRevision !== undefined
        ? { statusRevision: after.statusRevision }
        : {}),
      type: "status_changed",
      ...(options.skipSubtaskParentRefresh
        ? { skipSubtaskParentRefresh: true }
        : {}),
    });
  }
  const columnChanged =
    (!options.fields || options.fields.includes("status")) &&
    before.columnId !== undefined &&
    after.columnId !== undefined &&
    before.columnId !== after.columnId;
  if (columnChanged && !changed("status") && !options.skipSubtaskParentRefresh)
    await publishEvent("subtask-parents.refresh", {
      projects: await getSubtaskParentProjects([after.id]),
    });
  if (!options.skipRelationRefresh && (changed("status") || columnChanged))
    await publishEvent("task-relation.refresh", {
      projectId: after.projectId,
      userId,
    });
  if (changed("title"))
    await publishEvent("task.title_changed", {
      ...common,
      oldTitle: before.title,
      newTitle: after.title,
      type: "title_changed",
    });
  if (changed("priority"))
    await publishEvent("task.priority_changed", {
      ...common,
      oldPriority: before.priority,
      newPriority: after.priority,
      type: "priority_changed",
    });
  if (changed("userId")) {
    const assignee =
      options.assigneeName !== undefined
        ? { name: options.assigneeName ?? undefined }
        : after.userId
          ? (
              await db
                .select({ name: userTable.name })
                .from(userTable)
                .where(eq(userTable.id, after.userId))
                .limit(1)
            )[0]
          : undefined;
    await publishEvent(
      after.userId ? "task.assignee_changed" : "task.unassigned",
      {
        ...common,
        oldAssignee: before.userId,
        newAssignee: assignee?.name,
        newAssigneeId: after.userId,
        type: after.userId ? "assignee_changed" : "unassigned",
      },
    );
  }
  if (
    (!options.fields || options.fields.includes("dueDate")) &&
    before.dueDate?.getTime() !== after.dueDate?.getTime()
  )
    await publishEvent("task.due_date_changed", {
      ...common,
      oldDueDate: before.dueDate,
      newDueDate: after.dueDate,
      type: "due_date_changed",
    });
  if (
    (!options.fields || options.fields.includes("description")) &&
    before.description !== undefined &&
    before.description !== after.description
  ) {
    await publishEvent("task.description_changed", {
      ...common,
      oldDescription: before.description,
      newDescription: after.description,
      type: "description_changed",
    });
    await notifyDescriptionMentions({
      task: after,
      previousDescription: before.description,
      description: after.description,
      mentionerId: userId,
    });
  }
}
