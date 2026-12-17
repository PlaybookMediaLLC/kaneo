import { eq } from "drizzle-orm";
import { assistantInvolvements } from "../../../database/quills/schema/assistant";
import { conversationMessages } from "../../../database/quills/schema/conversation";
import type { Database } from "../../framework/define-route";
import { lastPublicMessage, latestInvolvement } from "../assistant-involvement";
import { handoffToTeam } from "../assistant-handoff";
import { conflict, notFound, type Conversation } from "../conversation-model";

type Feedback = { resolved?: boolean; rating?: 1 | 5; messageId?: string };

async function feedbackTarget(
  db: Database,
  conversation: Conversation,
  messageId?: string,
) {
  const latest = await latestInvolvement(db, conversation.id);
  if (!latest) throw notFound("Assistant involvement");
  const last = await lastPublicMessage(db, conversation.id);
  if (messageId && last?.id !== messageId) throw notFound("Assistant answer");
  if (
    !last?.metadata?.assistantReply ||
    last.metadata.assistantHandoff ||
    latest.pendingMessageId ||
    latest.status === "handed_off" ||
    latest.status === "abandoned" ||
    !latest.lastAssistantAnswerAt
  )
    throw conflict(
      "The assistant is no longer waiting for feedback on that answer.",
    );
  return { last, latest };
}

/** ownConversation has checked the customer and locked this conversation. */
export async function recordAssistantFeedback(
  db: Database,
  conversation: Conversation,
  body: Feedback,
) {
  if (conversation.channel !== "messenger")
    throw conflict("Only messenger answers accept feedback.");
  const { last, latest } = await feedbackTarget(
    db,
    conversation,
    body.messageId,
  );
  const now = new Date();
  await db
    .update(conversationMessages)
    .set({
      metadata: {
        ...last.metadata,
        ...(body.rating && { assistantRating: body.rating }),
        ...(body.resolved !== undefined && {
          assistantResolved: body.resolved,
        }),
      },
    })
    .where(eq(conversationMessages.id, last.id));
  if (body.resolved === false) {
    const replyId = await handoffToTeam(db, conversation, {
      reason: "explicit_request",
      attemptedSteps: ["Customer reported that the answer did not help."],
    });
    if (body.rating)
      await db
        .update(assistantInvolvements)
        .set({ rating: body.rating })
        .where(eq(assistantInvolvements.id, latest.id));
    return { replyId, involvementId: latest.id, status: "handed_off" as const };
  }
  const status = body.resolved ? "resolved_confirmed" : latest.status;
  await db
    .update(assistantInvolvements)
    .set({
      status,
      rating: body.rating ?? latest.rating,
      endedAt: body.resolved ? (latest.endedAt ?? now) : latest.endedAt,
    })
    .where(eq(assistantInvolvements.id, latest.id));
  return { involvementId: latest.id, status };
}
