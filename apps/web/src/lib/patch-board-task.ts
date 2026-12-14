import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";

function normalizeDescriptionPatch(update?: Partial<Task>) {
  if (!update || !("description" in update)) return update;
  const deferred =
    new TextEncoder().encode(update.description ?? "").byteLength > 64 * 1024;
  return {
    ...update,
    description: deferred ? null : update.description,
    descriptionDeferred: update.descriptionDeferred ?? deferred,
  };
}

function resolveTargetBucket(params: {
  task: Task;
  patch?: Partial<Task>;
  sourceIndex: number;
  columns: ProjectWithTasks["columns"];
  plannedTasks: Task[];
  archivedTasks: Task[];
}): Task[] | null {
  const { task, patch, sourceIndex, columns, plannedTasks, archivedTasks } =
    params;
  if (task.status === "planned" || task.status === "archived") {
    task.columnId = null;
    return task.status === "planned" ? plannedTasks : archivedTasks;
  }
  if (
    patch?.columnId === undefined &&
    sourceIndex !== -1 &&
    columns[sourceIndex].slug === task.status
  ) {
    // Partial edits have no column ID. The cached bucket is already exact.
    return columns[sourceIndex].tasks;
  }
  const matches = columns.filter(
    (column) =>
      column.slug === task.status &&
      (patch?.columnId == null || column.columnId === patch.columnId),
  );
  if (matches.length !== 1) return null;
  if (patch?.columnId === undefined) task.columnId = matches[0].columnId;
  return matches[0].tasks;
}

/** Preserve board-only metadata while applying a bounded task refresh. */
export function patchBoardTask(
  board: ProjectWithTasks,
  taskId: string,
  update?: Partial<Task>,
) {
  const patch = normalizeDescriptionPatch(update);
  const isTask = (task: Task) => task.id === taskId;
  const sourceIndex = board.columns.findIndex((column) =>
    column.tasks.some(isTask),
  );
  const existing =
    board.columns[sourceIndex]?.tasks.find(isTask) ??
    board.plannedTasks.find(isTask) ??
    board.archivedTasks.find(isTask);
  const belongs = patch && patch.projectId === board.id;
  const task =
    belongs && patch
      ? ({
          ...existing,
          ...patch,
          assigneeId:
            "userId" in patch
              ? (patch.userId ?? null)
              : (existing?.assigneeId ?? null),
        } as Task)
      : undefined;
  const columns = board.columns.map((column) => ({
    ...column,
    tasks: column.tasks.filter((t) => t.id !== taskId),
  }));
  const plannedTasks = board.plannedTasks.filter((t) => t.id !== taskId);
  const archivedTasks = board.archivedTasks.filter((t) => t.id !== taskId);
  if (task) {
    const target = resolveTargetBucket({
      task,
      patch,
      sourceIndex,
      columns,
      plannedTasks,
      archivedTasks,
    });
    if (!target) return null;
    target.push(task);
    target.sort((left, right) => (left.position ?? 0) - (right.position ?? 0));
  }
  return { ...board, columns, plannedTasks, archivedTasks };
}
