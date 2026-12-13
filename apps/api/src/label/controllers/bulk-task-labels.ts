import { and, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { labelTable } from "../../database/schema";
import { lockLabelDefinition } from "../lock-label-definition";
import { lockLabelTask, lockLabelTasks } from "../lock-label-task";
import {
  type LabelTransaction,
  withLabelTransaction,
} from "../with-label-transaction";

async function lockAuthorizedBulkTasks(
  tx: LabelTransaction,
  tasks: { id: string; projectId: string }[],
  workspaceId: string,
  userId: string,
) {
  const projects = new Map(tasks.map((task) => [task.id, task.projectId]));
  const taskIds = [...projects.keys()];
  const locked = await lockLabelTasks(tx, taskIds, userId);
  if (
    locked.length !== taskIds.length ||
    locked.some(
      (row) =>
        row.workspaceId !== workspaceId ||
        row.projectId !== projects.get(row.id),
    )
  )
    throw new HTTPException(409, {
      message: "Tasks changed projects; retry the operation",
    });
  if (locked.some((row) => !row.allowed))
    throw new HTTPException(403, {
      message: "You don't have access to this project",
    });
  return { taskIds, locked };
}

function insertLabelChunk(
  tx: LabelTransaction,
  params: {
    taskIds: string[];
    definition: { name: string; color: string };
    workspaceLabelId: string | null;
    workspaceId: string;
  },
) {
  const { taskIds, definition, workspaceLabelId, workspaceId } = params;
  return tx
    .insert(labelTable)
    .values(
      taskIds.map((taskId) => ({
        name: definition.name,
        color: definition.color,
        workspaceLabelId,
        workspaceId,
        taskId,
      })),
    )
    .onConflictDoNothing({ target: [labelTable.taskId, labelTable.name] })
    .returning();
}

async function applyBulkAddLabel(
  tx: LabelTransaction,
  params: {
    label: typeof labelTable.$inferSelect;
    locked: { id: string }[];
    taskIds: string[];
    workspaceId: string;
    workspaceLabelId: string | null;
  },
) {
  const { label, locked, taskIds, workspaceId, workspaceLabelId } = params;
  const definition = await lockLabelDefinition(tx, label, workspaceId);

  // Keep multi-row inserts below the PostgreSQL parameter limit.
  const inserted: (typeof labelTable.$inferSelect)[] = [];
  for (let start = 0; start < locked.length; start += 500) {
    const rows = await insertLabelChunk(tx, {
      taskIds: locked.slice(start, start + 500).map(({ id }) => id),
      definition,
      workspaceLabelId,
      workspaceId,
    });
    inserted.push(...rows);
  }
  // A selected task may already carry a provider copy. As with individual
  // attachment, preserve its ID and do not emit a second assignment event.
  const refreshed = workspaceLabelId
    ? await tx
        .update(labelTable)
        .set({ workspaceLabelId, color: definition.color })
        .where(
          and(
            eq(labelTable.workspaceId, workspaceId),
            eq(labelTable.name, definition.name),
            inArray(labelTable.taskId, taskIds),
            or(
              isNull(labelTable.workspaceLabelId),
              and(
                eq(labelTable.workspaceLabelId, workspaceLabelId),
                ne(labelTable.color, definition.color),
              ),
            ),
          ),
        )
        .returning({ taskId: labelTable.taskId })
    : [];
  return { assignments: inserted, refreshed };
}

export function bulkTaskLabels(
  tasks: { id: string; projectId: string }[],
  operation: "addLabel" | "removeLabel",
  labelId: string,
  workspaceId: string,
  userId: string,
) {
  return withLabelTransaction(async (tx) => {
    const { taskIds, locked } = await lockAuthorizedBulkTasks(
      tx,
      tasks,
      workspaceId,
      userId,
    );

    const [label] = await tx
      .select()
      .from(labelTable)
      .where(
        operation === "removeLabel"
          ? and(
              eq(labelTable.id, labelId),
              eq(labelTable.workspaceId, workspaceId),
            )
          : eq(labelTable.id, labelId),
      )
      .for("share");
    if (!label) throw new HTTPException(404, { message: "Label not found" });
    if (label.workspaceId !== workspaceId)
      throw new HTTPException(400, {
        message: "Label and tasks must belong to the same workspace",
      });
    if (label.taskId)
      await lockLabelTask(tx, label.taskId, userId, workspaceId);
    const workspaceLabelId = label.taskId ? label.workspaceLabelId : label.id;
    if (operation === "removeLabel") {
      // The CLI and pickers send one representative for a label name. Only
      // the explicitly selected, authorized tasks participate in this action.
      const assignments = await tx
        .delete(labelTable)
        .where(
          and(
            eq(labelTable.workspaceId, workspaceId),
            eq(labelTable.name, label.name),
            inArray(labelTable.taskId, taskIds),
          ),
        )
        .returning();
      return { assignments, refreshed: [] };
    }

    return applyBulkAddLabel(tx, {
      label,
      locked,
      taskIds,
      workspaceId,
      workspaceLabelId,
    });
  });
}
