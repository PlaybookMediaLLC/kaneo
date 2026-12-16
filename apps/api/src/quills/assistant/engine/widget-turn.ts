import { latestInvolvement } from "../../support/assistant-involvement";
import { eq, sql } from "drizzle-orm";
import type { Database } from "../../framework/define-route";
import { assistantInvolvements as involvement } from "../../../database/quills/schema/assistant";
import type { conversationMessages as messages } from "../../../database/quills/schema/conversation";
import { rateBucket } from "../../../database/quills/schema/kv";
import type { QuillsChange } from "../../framework/define-route";
import type { Conversation } from "../../support/conversation-model";
import { resolveWorkspaceAiConfig } from "../budget";
import { agentMayReply, customerPolicy, widgetChat } from "./customer-policy";

type MessageId = typeof messages.$inferSelect.id;

/** Caller holds the conversation lock. A newer visitor message is picked up at delivery. */
async function requestWidgetTurn(
  db: Database,
  conversation: Conversation,
  messageId: MessageId,
) {
  if (!agentMayReply(conversation)) return;
  const policy = await customerPolicy(db, conversation);
  if (!policy || !(await resolveWorkspaceAiConfig(db))) return;
  const latest = await latestInvolvement(db, conversation.id);
  if (latest && (latest.status !== "active" || latest.pendingMessageId)) return;
  if (!latest) {
    await db.insert(involvement).values({
      conversationId: conversation.id,
      triggeredBy: "first_touch",
      pendingMessageId: messageId,
    });
  } else {
    await db
      .update(involvement)
      .set({ pendingMessageId: messageId })
      .where(eq(involvement.id, latest.id));
  }
  return turnRequest(conversation.id, messageId);
}

export function turnRequest(
  conversationId: Conversation["id"],
  messageId: MessageId,
): QuillsChange {
  return {
    type: "assistant.turn_requested",
    entityType: "conversation_message",
    entityId: messageId,
    payload: { conversationId },
  };
}

// One reservation per attempt, including retries. Expire at midnight UTC.
export const DAILY_WIDGET_TURNS = 1000;
export async function reserveWidgetTurn(db: Database) {
  const [reserved] = await db
    .insert(rateBucket)
    .values({
      workspaceKey: "_",
      key: "assistant:widget:daily",
      count: 1,
      windowExpiresAt: sql`(date_trunc('day', now() at time zone 'UTC') + interval '1 day') at time zone 'UTC'`,
    })
    .onConflictDoUpdate({
      target: [rateBucket.workspaceId, rateBucket.workspaceKey, rateBucket.key],
      set: {
        count: sql`case when ${rateBucket.windowExpiresAt} <= now() then 1 else ${rateBucket.count} + 1 end`,
        windowExpiresAt: sql`excluded.window_expires_at`,
      },
      setWhere: sql`${rateBucket.windowExpiresAt} <= now() or ${rateBucket.count} < ${DAILY_WIDGET_TURNS}`,
    })
    .returning({ count: rateBucket.count });
  return !!reserved;
}

/** All customer entry points use the stored conversation source, including signed request links. */
export async function widgetDispatch(
  db: Database,
  conversation: Conversation,
  messageId: MessageId,
) {
  if (!widgetChat(conversation)) return;
  return {
    source: "widget",
    turn: await requestWidgetTurn(db, conversation, messageId),
  };
}

export function customerMessageEvents(
  raw: unknown,
  messageId: string,
  conversationId?: string,
  first = false,
): QuillsChange[] {
  const { dispatch, conversationId: linkedId } = raw as {
    dispatch?: Awaited<ReturnType<typeof widgetDispatch>>;
    conversationId?: string;
  };
  const id = conversationId ?? linkedId ?? "";
  const source: Record<string, string> = dispatch
    ? { source: dispatch.source }
    : {};
  const change: QuillsChange = first
    ? {
        type: "conversation.created",
        entityType: "conversation",
        entityId: id,
        payload: { messageId, ...source },
      }
    : {
        type: "message.created",
        entityType: "conversation_message",
        entityId: messageId,
        payload: { conversationId: id, ...source },
      };
  return dispatch?.turn ? [change, dispatch.turn] : [change];
}
