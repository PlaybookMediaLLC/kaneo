import createActivities from "../../activity/controllers/create-activities";
import type { DbOrTx } from "../../project-access/db-or-tx";

export async function recordTaskCreation(
  tx: DbOrTx,
  taskId: string | undefined,
  userId: string | undefined,
  imported = false,
) {
  if (!taskId || !userId) return;
  await createActivities(
    [
      {
        taskId,
        type: imported ? "create" : "created",
        userId,
        content: imported ? "imported the task" : null,
        eventData: {},
      },
    ],
    tx,
  );
}

export function statusActivity(
  before: { id: string; status: string },
  status: string,
  userId?: string,
) {
  if (before.status === status) return [];
  return [
    {
      taskId: before.id,
      type: "status_changed",
      userId: userId ?? null,
      content: null,
      eventData: { oldStatus: before.status, newStatus: status },
    },
  ];
}

export function dueDateActivity(
  before: { id: string; dueDate: Date | null },
  dueDate: Date | null,
  userId?: string,
) {
  if (before.dueDate?.getTime() === dueDate?.getTime()) return [];
  return [
    {
      taskId: before.id,
      type: "due_date_changed",
      userId: userId ?? null,
      content: null,
      eventData: {
        oldDueDate: before.dueDate?.toISOString() ?? null,
        newDueDate: dueDate?.toISOString() ?? null,
      },
    },
  ];
}
