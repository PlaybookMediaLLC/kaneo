import { and, eq, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  activityTable,
  assetTable,
  projectTable,
  taskTable,
} from "../../database/schema";
import { findInaccessibleProjectIds } from "../../project-access/find-inaccessible-project-ids";
import { scheduleOrphanedAssetCleanup } from "../../storage/cleanup-assets";
import { lockTaskCommentAccess } from "../../task/controllers/lock-task-update-access";
import { hasActiveTaskShare } from "../../utils/task-share-access";

type CommentTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function lockAuthoredComment(
  tx: CommentTransaction,
  params: {
    userId: string;
    workspaceId: string;
    authoredComment: SQL | undefined;
  },
) {
  const { userId, workspaceId, authoredComment } = params;
  await lockTaskCommentAccess(tx, workspaceId, userId);
  // Keep the project in this workspace and reject a task that moved while
  // this transaction was waiting for its lock.
  const [project] = await tx
    .select({ id: projectTable.id, taskId: taskTable.id })
    .from(projectTable)
    .innerJoin(taskTable, eq(taskTable.projectId, projectTable.id))
    .innerJoin(activityTable, eq(activityTable.taskId, taskTable.id))
    .where(and(authoredComment, eq(projectTable.workspaceId, workspaceId)))
    .for("share", { of: projectTable });
  if (!project) {
    throw new HTTPException(404, {
      message: "Comment not found or you are not the author",
    });
  }
  if (
    (await findInaccessibleProjectIds(userId, [project.id], tx)).length &&
    !(await hasActiveTaskShare(userId, workspaceId, project.taskId, tx))
  ) {
    throw new HTTPException(403, {
      message: "You don't have access to this project",
    });
  }
  const [before] = await tx
    .select({
      taskId: taskTable.id,
      projectId: taskTable.projectId,
      content: activityTable.content,
    })
    .from(taskTable)
    .innerJoin(activityTable, eq(activityTable.taskId, taskTable.id))
    .where(and(authoredComment, eq(taskTable.projectId, project.id)))
    .limit(1)
    .for("update");
  if (!before) {
    throw new HTTPException(404, {
      message: "Comment not found or you are not the author",
    });
  }
  return before;
}

export function mutateComment(
  userId: string,
  id: string,
  content: string | null,
  workspaceId: string,
) {
  const authoredComment = and(
    eq(activityTable.id, id),
    eq(activityTable.userId, userId),
    eq(activityTable.type, "comment"),
  );
  return db.transaction(async (tx) => {
    const before = await lockAuthoredComment(tx, {
      userId,
      workspaceId,
      authoredComment,
    });

    // An activity FK cascades on delete, even if the description still uses
    // this file. Let the same delayed reference check handle attached rows.
    const detached =
      content === null
        ? await tx
            .update(assetTable)
            .set({ activityId: null })
            .where(
              and(
                eq(assetTable.taskId, before.taskId),
                eq(assetTable.activityId, id),
              ),
            )
            .returning({ id: assetTable.id })
        : [];
    const [activity] =
      content === null
        ? await tx.delete(activityTable).where(authoredComment).returning()
        : await tx
            .update(activityTable)
            .set({ content })
            .where(authoredComment)
            .returning();
    if (!activity) {
      throw new HTTPException(404, {
        message: "Comment not found or you are not the author",
      });
    }

    await scheduleOrphanedAssetCleanup(
      tx,
      before.taskId,
      before.content,
      content,
      detached.map((asset) => asset.id),
    );
    return { activity, projectId: before.projectId };
  });
}
