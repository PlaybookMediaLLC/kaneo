import { and, eq, inArray, or } from "drizzle-orm";
import db from "../../database";
import {
  projectTable,
  taskRelationTable,
  taskShareTable,
  taskTable,
  userTable,
} from "../../database/schema";
import { projectAccessCondition } from "../../project-access/project-access-condition";
import {
  subtaskIsCompleted,
  taskIsCompleted,
} from "../../task/task-is-completed";

async function getTaskRelations(
  taskId: string,
  workspaceId: string,
  userId: string,
  options?: { limitedOnly?: boolean },
) {
  const relations = await db
    .select({
      id: taskRelationTable.id,
      sourceTaskId: taskRelationTable.sourceTaskId,
      targetTaskId: taskRelationTable.targetTaskId,
      relationType: taskRelationTable.relationType,
      createdAt: taskRelationTable.createdAt,
    })
    .from(taskRelationTable)
    .where(
      or(
        eq(taskRelationTable.sourceTaskId, taskId),
        eq(taskRelationTable.targetTaskId, taskId),
      ),
    );

  const taskIds = new Set<string>();
  for (const rel of relations) {
    taskIds.add(rel.sourceTaskId);
    taskIds.add(rel.targetTaskId);
  }

  if (!taskIds.size) return [];
  const baseQuery = db
    .select({
      id: taskTable.id,
      title: taskTable.title,
      status: taskTable.status,
      isCompleted: taskIsCompleted,
      subtaskIsCompleted,
      priority: taskTable.priority,
      number: taskTable.number,
      projectId: taskTable.projectId,
      userId: taskTable.userId,
      assigneeName: userTable.name,
    })
    .from(taskTable)
    .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
    .leftJoin(userTable, eq(taskTable.userId, userTable.id));

  const taskRows = options?.limitedOnly
    ? await baseQuery
        .innerJoin(
          taskShareTable,
          and(
            eq(taskShareTable.taskId, taskTable.id),
            eq(taskShareTable.projectId, taskTable.projectId),
            eq(taskShareTable.workspaceId, workspaceId),
            eq(taskShareTable.userId, userId),
          ),
        )
        .where(
          and(
            inArray(taskTable.id, [...taskIds]),
            eq(projectTable.workspaceId, workspaceId),
          ),
        )
    : await baseQuery.where(
        and(
          inArray(taskTable.id, [...taskIds]),
          eq(projectTable.workspaceId, workspaceId),
          projectAccessCondition(userId, projectTable.id),
        ),
      );

  const tasks = new Map(
    taskRows.map(({ subtaskIsCompleted, ...task }) => [
      task.id,
      { task, subtaskIsCompleted },
    ]),
  );

  return relations.flatMap((rel) => {
    const source = tasks.get(rel.sourceTaskId);
    const target = tasks.get(rel.targetTaskId);
    if (!source || !target) return [];
    return [
      {
        ...rel,
        sourceTask: source.task,
        targetTask:
          rel.relationType === "subtask"
            ? { ...target.task, isCompleted: target.subtaskIsCompleted }
            : target.task,
      },
    ];
  });
}

export default getTaskRelations;
