import { and, eq } from "drizzle-orm";
import db, { schema } from "../database";
import {
  QuillsWorkspaceUnavailable,
  withQuillsSystemWorkspace,
} from "../database/quills/client";
import { itemShares } from "../database/quills/schema/item-shares";

export async function clearMemberItemShares(
  workspaceId: string,
  userId: string,
): Promise<void> {
  await db
    .delete(schema.taskShareTable)
    .where(
      and(
        eq(schema.taskShareTable.workspaceId, workspaceId),
        eq(schema.taskShareTable.userId, userId),
      ),
    );
  await withQuillsSystemWorkspace(workspaceId, async (quillsDb) => {
    await quillsDb
      .delete(itemShares)
      .where(
        and(
          eq(itemShares.workspaceId, workspaceId),
          eq(itemShares.kaneoUserId, userId),
        ),
      );
  }).catch((error) => {
    if (error instanceof QuillsWorkspaceUnavailable) return;
    console.error("Quills item share cleanup failed:", error);
  });
}
