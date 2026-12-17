import { and, count, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { isTypeId } from "@kaneo/ids";
import type { DeclineTopicRule } from "@quills/ai/customer-agent";
import type { Database } from "../../../database/quills/client";
import { agentDeclineTopics } from "../../../database/quills/schema/agent-guardrails";
import { principal } from "../../../database/quills/schema/auth";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import { isSpamBlocked } from "../../framework/anti-spam";
import type { Conversation } from "../../support/conversation-model";
import { AiError } from "../provider";
import {
  checkAiBudget,
  countMonthlyAiReplies,
  resolveWorkspaceAiConfig,
} from "../budget";
import { loadGuidance } from "./agent-guidance";
import { agentMayReply, customerPolicy } from "./customer-policy";
import {
  lastPublicMessage,
  latestInvolvement,
} from "../../support/assistant-involvement";

export async function blockedVisitor(db: Database, conversation: Conversation) {
  const [visitor] = await db
    .select({ blockedAt: principal.blockedAt })
    .from(principal)
    .where(eq(principal.id, conversation.visitorPrincipalId))
    .limit(1);
  if (!visitor || visitor.blockedAt) return true;
  const blocked = await isSpamBlocked(db, {
    principalId: conversation.visitorPrincipalId,
    email: conversation.visitorEmail,
  });
  return blocked.blocked;
}

async function agentContext(db: Database, conversation: Conversation) {
  // Count AI replies sent to this customer across conversations in the past hour (5/hr cap).
  const oneHourAgo = new Date(Date.now() - 3_600_000);
  const [recentAi] = await db
    .select({ n: count() })
    .from(conversationMessages)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationMessages.conversationId),
    )
    .where(
      and(
        eq(conversations.visitorPrincipalId, conversation.visitorPrincipalId),
        sql`coalesce(${conversationMessages.metadata}->>'assistantReply', 'false') = 'true'`,
        gte(conversationMessages.createdAt, oneHourAgo),
      ),
    );

  const declineTopicRows = await db
    .select({
      slug: agentDeclineTopics.slug,
      label: agentDeclineTopics.label,
      policy: agentDeclineTopics.policy,
      examples: agentDeclineTopics.examples,
      enabled: agentDeclineTopics.enabled,
    })
    .from(agentDeclineTopics);

  const transcript = (
    await db
      .select({
        senderType: conversationMessages.senderType,
        content: conversationMessages.content,
        metadata: conversationMessages.metadata,
      })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.conversationId, conversation.id),
          eq(conversationMessages.isInternal, false),
          eq(conversationMessages.sendStatus, "sent"),
          isNull(conversationMessages.deletedAt),
        ),
      )
      .orderBy(desc(conversationMessages.createdAt))
      .limit(12)
  ).reverse();
  const guidance = await loadGuidance(db, "agent");
  return {
    recentAiReplies: recentAi?.n ?? 0,
    declineTopics: declineTopicRows as DeclineTopicRule[],
    transcript,
    guidance,
    cardOffered: transcript.some((row) => row.metadata?.feedbackCard),
  };
}

async function loadTrigger(db: Database, messageId: string) {
  if (!isTypeId(messageId, "conversation_msg")) return null;
  const [trigger] = await db
    .select({ conversationId: conversationMessages.conversationId })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.id, messageId),
        eq(conversationMessages.senderType, "visitor"),
        eq(conversationMessages.isInternal, false),
        isNull(conversationMessages.deletedAt),
      ),
    )
    .limit(1);
  if (!trigger?.conversationId) return null;
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, trigger.conversationId));
  if (!conversation || !agentMayReply(conversation)) return null;
  return conversation;
}

async function turnBudget(db: Database, requested: boolean) {
  const budgetCheck = await checkAiBudget(db);
  const resolvedAiConfig = await resolveWorkspaceAiConfig(
    db,
    budgetCheck.degradedMode === "cheaper_model"
      ? budgetCheck.cheaperModel
      : null,
  );
  if (!resolvedAiConfig) {
    if (requested) throw new AiError("not_configured");
    return null;
  }
  const monthlyAiReplies = resolvedAiConfig.isByok
    ? 0
    : await countMonthlyAiReplies(db);
  return { budgetCheck, resolvedAiConfig, monthlyAiReplies };
}

export async function loadCustomerTurn(
  db: Database,
  messageId: string,
  requested: boolean,
) {
  const conversation = await loadTrigger(db, messageId);
  if (!conversation) return null;
  const policy = await customerPolicy(db, conversation);
  if (!policy || (await blockedVisitor(db, conversation))) return null;
  const involvement = await latestInvolvement(db, conversation.id);
  if (involvement && involvement.status !== "active") return null;
  if (
    (requested || involvement?.pendingMessageId) &&
    involvement?.pendingMessageId !== messageId
  )
    return null;
  const message = await lastPublicMessage(db, conversation.id);
  if (
    message?.senderType !== "visitor" ||
    message.principalId !== conversation.visitorPrincipalId
  )
    return null;
  const budget = await turnBudget(db, requested);
  if (!budget) return null;
  return {
    ...policy,
    ...(await agentContext(db, conversation)),
    conversation,
    involvement,
    triggerMessageId: message.id,
    question: message.content,
    ...budget,
  };
}

export type CustomerTurn = NonNullable<
  Awaited<ReturnType<typeof loadCustomerTurn>>
>;
