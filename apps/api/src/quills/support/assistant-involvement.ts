import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "../framework/define-route";
import { assistantInvolvements as involvement } from "../../database/quills/schema/assistant";
import { conversationMessages as messages } from "../../database/quills/schema/conversation";
import type { Conversation } from "./conversation-model";

export async function latestInvolvement(db: Database, id: Conversation["id"]) {
  const [latest] = await db
    .select()
    .from(involvement)
    .where(eq(involvement.conversationId, id))
    .orderBy(desc(involvement.createdAt), desc(involvement.id))
    .limit(1);
  return latest;
}

export async function lastPublicMessage(db: Database, id: Conversation["id"]) {
  const [last] = await db
    .select({
      id: messages.id,
      senderType: messages.senderType,
      content: messages.content,
      principalId: messages.principalId,
      metadata: messages.metadata,
    })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, id),
        eq(messages.isInternal, false),
        eq(messages.sendStatus, "sent"),
        isNull(messages.deletedAt),
        sql`${messages.senderType} in ('visitor','agent')`,
      ),
    )
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(1);
  return last;
}

export async function stopCustomerAgent(
  db: Database,
  conversationId: Conversation["id"],
) {
  await db
    .update(involvement)
    .set({ status: "handed_off", endedAt: new Date(), pendingMessageId: null })
    .where(
      and(
        eq(involvement.conversationId, conversationId),
        eq(involvement.status, "active"),
      ),
    );
}
