import { isTypeId } from "@kaneo/ids";
import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "../../../database/quills/client";
import { assistantInvolvements } from "../../../database/quills/schema/assistant";
import { recordQuillsChanges } from "../../events";

export async function abandonTurns(db: Database, messageIds: string[]) {
  const ids = messageIds.filter((id) => isTypeId(id, "conversation_msg"));
  if (!ids.length) return;
  const failed = await db
    .update(assistantInvolvements)
    .set({ pendingMessageId: null, endedAt: new Date(), status: "abandoned" })
    .where(
      and(
        inArray(assistantInvolvements.pendingMessageId, ids),
        eq(assistantInvolvements.status, "active"),
      ),
    )
    .returning({
      id: assistantInvolvements.id,
      conversationId: assistantInvolvements.conversationId,
    });
  await recordQuillsChanges(
    db,
    null,
    failed.map((row) => ({
      type: "assistant.turn_failed",
      entityType: "assistant_involvement",
      entityId: row.id,
      payload: { conversationId: row.conversationId },
    })),
  );
}
