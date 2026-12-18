import { digest } from "../../framework/signed";
import { abandonTurns } from "./turn-failure";
import { eq, sql } from "drizzle-orm";
import type { Database } from "../../../database/quills/client";
import { assistantDraftReplies } from "../../../database/quills/schema/agent-guardrails";
import {
  assistantInvolvements as involvements,
  type AssistantHandoffReason,
  type AssistantInvolvementSource,
} from "../../../database/quills/schema/assistant";
import {
  conversationMessages as messages,
  conversations,
} from "../../../database/quills/schema/conversation";
import type { ConversationMessageCitation } from "../../../database/quills/types";
import { recordQuillsChange } from "../../events";
import {
  assistantPrincipal,
  handoffToTeam,
  assistantReplyEvent,
} from "../../support/assistant-handoff";
import {
  preview,
  systemNotice,
  type Conversation,
} from "../../support/conversation-model";
import { resolveWorkspaceAiConfig } from "../budget";
import { logUsage, type UsageEntry } from "../runs";
import { blockedVisitor, type CustomerTurn } from "./customer-context";
import { agentMayReply, customerPolicy } from "./customer-policy";
import { publicSources, type Near, type Source } from "./retrieval";
import { turnRequest } from "./widget-turn";
import {
  lastPublicMessage,
  latestInvolvement,
} from "../../support/assistant-involvement";

export type CustomerDecision = {
  outcome: "answer" | "handoff";
  reply: string;
  citations: ConversationMessageCitation[];
  confidence: number | null;
  handoffReason?: AssistantHandoffReason;
  card?: { title: string; body: string; status: "proposed" };
  sourcesConsulted: AssistantInvolvementSource[];
};
type Trace = {
  usage: UsageEntry[];
  attemptedSteps: string[];
  near: Near | null;
  sources: Source[];
};

async function deliveryPolicy(
  db: Database,
  current: Conversation,
  turn: CustomerTurn,
) {
  const policy = await customerPolicy(db, current);
  const last = await lastPublicMessage(db, current.id);
  if (
    !agentMayReply(current) ||
    !policy ||
    current.visitorPrincipalId !== turn.conversation.visitorPrincipalId ||
    last?.senderType !== "visitor" ||
    last.principalId !== current.visitorPrincipalId ||
    policy.widget !== turn.widget ||
    (await blockedVisitor(db, current)) ||
    !(await resolveWorkspaceAiConfig(db))
  )
    return null;
  return { policy, last };
}

function ownsTurn(turn: CustomerTurn, latest: CustomerTurn["involvement"]) {
  return (
    latest?.id === turn.involvement?.id &&
    latest?.pendingMessageId === turn.involvement?.pendingMessageId &&
    (!latest || latest.status === "active")
  );
}

async function deliveryTarget(db: Database, turn: CustomerTurn) {
  const [current] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, turn.conversation.id))
    .for("update");
  if (!current) return;
  const latest = await latestInvolvement(db, current.id);
  if (!ownsTurn(turn, latest)) return;
  const eligible = await deliveryPolicy(db, current, turn);
  if (!eligible) {
    if (latest?.pendingMessageId)
      await abandonTurns(db, [latest.pendingMessageId]);
    return;
  }
  const { policy, last } = eligible;
  if (
    last.id !== turn.triggerMessageId ||
    last.content !== turn.question ||
    policy.revision !== turn.revision ||
    policy.releaseId !== turn.releaseId
  ) {
    if (latest?.pendingMessageId) {
      await db
        .update(involvements)
        .set({ pendingMessageId: last.id })
        .where(eq(involvements.id, latest.id));
      await recordQuillsChange(db, null, turnRequest(current.id, last.id));
    }
    return;
  }
  return current;
}

async function saveDraft(
  db: Database,
  turn: CustomerTurn,
  decision: CustomerDecision,
  sources: Source[],
) {
  const [draft] = await db
    .insert(assistantDraftReplies)
    .values({
      conversationId: turn.conversation.id,
      triggerMessageId: turn.triggerMessageId,
      content: decision.reply,
      citations: decision.citations.map((cite) => {
        const source = sources.find((row) => row.id === cite.id);
        return source
          ? { ...cite, excerptDigest: digest(source.excerpt) }
          : cite;
      }),
      confidence: decision.confidence ?? 0,
      status: "pending",
    })
    .returning({ id: assistantDraftReplies.id });
  await recordQuillsChange(db, null, {
    type: "assistant_draft.created",
    entityType: "assistant_draft_reply",
    entityId: draft!.id,
    payload: { conversationId: turn.conversation.id },
  });
}

async function publishAnswer(
  db: Database,
  turn: CustomerTurn,
  decision: CustomerDecision,
) {
  const content = decision.reply.trim();
  const conversationId = turn.conversation.id;
  const [message] = await db
    .insert(messages)
    .values({
      conversationId,
      principalId: await assistantPrincipal(db, turn.config.identity.name),
      senderType: "agent",
      content,
      citations: decision.citations,
      metadata: {
        assistantReply: true,
        ...(decision.card && { feedbackCard: decision.card }),
      },
    })
    .returning({ id: messages.id, createdAt: messages.createdAt });
  await db
    .update(conversations)
    .set({
      lastMessageAt: message!.createdAt,
      lastMessagePreview: preview(content),
      updatedAt: message!.createdAt,
      waitingSince: null,
      promisedReplyAt: null,
    })
    .where(eq(conversations.id, conversationId));
  await recordQuillsChange(db, null, {
    type: "message.created",
    entityType: "conversation_message",
    entityId: message!.id,
    payload: { conversationId, source: "assistant" },
  });
}

async function handoff(
  db: Database,
  conversation: Conversation,
  decision: CustomerDecision,
  attemptedSteps: string[],
) {
  const reason = decision.handoffReason ?? "cannot_answer";
  const replyId = await handoffToTeam(db, conversation, {
    reason,
    attemptedSteps,
    confidence: decision.confidence,
    sources: decision.sourcesConsulted.length
      ? decision.sourcesConsulted
      : undefined,
  });
  await recordQuillsChange(
    db,
    null,
    assistantReplyEvent(conversation.id, replyId),
  );
  await systemNotice(db, conversation.id, "A teammate will reply here.", {
    event: { kind: "assistant_handoff" },
  });
  await recordQuillsChange(db, null, {
    type: "conversation.handed_off",
    entityType: "conversation",
    entityId: conversation.id,
    payload: { reason },
  });
}

async function stillPublic(db: Database, turn: CustomerTurn, trace: Trace) {
  if (!turn.widget || !trace.sources.length) return true;
  const available = await publicSources(
    db,
    turn.config.agent.knowledge,
    turn.question,
    trace.near,
  );
  return trace.sources.every((before) =>
    available.some(
      (source) =>
        source.id === before.id &&
        source.type === before.type &&
        source.title === before.title &&
        source.url === before.url &&
        source.excerpt === before.excerpt,
    ),
  );
}

export async function commitCustomerTurn(
  db: Database,
  turn: CustomerTurn,
  decision: CustomerDecision,
  trace: Trace,
) {
  if (trace.usage.length) await logUsage(db, trace.usage);
  const current = await deliveryTarget(db, turn);
  if (!current) return;
  if (!(await stillPublic(db, turn, trace))) {
    return handoff(
      db,
      current,
      { ...decision, handoffReason: "safety", sourcesConsulted: [] },
      ["Public knowledge changed during the turn."],
    );
  }
  if (decision.outcome === "handoff")
    return handoff(db, current, decision, trace.attemptedSteps);
  const budgetTriggered = turn.budgetCheck.degradedMode === "draft_mode";
  const draft = turn.channelSettings.mode === "draft" || budgetTriggered;
  if (draft) await saveDraft(db, turn, decision, trace.sources);
  else await publishAnswer(db, turn, decision);
  if (budgetTriggered) {
    await emitBudgetExceededOnce(
      db,
      current.workspaceId,
      turn.budgetCheck.reason ?? undefined,
    );
  }
  await persistInvolvementTurn(db, turn, current.id, decision, draft);
}

async function emitBudgetExceededOnce(
  db: Database,
  workspaceId: string,
  reason: string | undefined,
) {
  const period = reason?.includes("month") ? "monthly" : "daily";
  const now = new Date();
  const bucket =
    period === "monthly"
      ? now.toISOString().slice(0, 7)
      : now.toISOString().slice(0, 10);
  const expiresAt = new Date(
    now.getTime() + (period === "monthly" ? 35 : 2) * 86_400_000,
  );
  const { kvStore } = await import("../../../database/quills/schema/kv");
  const inserted = await db
    .insert(kvStore)
    .values({
      workspaceKey: "_",
      key: `assistant:budget-alert:${period}:${bucket}`,
      value: { period, bucket },
      expiresAt,
    })
    .onConflictDoNothing()
    .returning({ key: kvStore.key });
  if (inserted.length === 0) return;
  await recordQuillsChange(db, null, {
    type: "assistant.budget_exceeded",
    entityType: "settings",
    entityId: workspaceId,
    payload: { period },
  });
}

async function persistInvolvementTurn(
  db: Database,
  turn: CustomerTurn,
  conversationId: Conversation["id"],
  decision: CustomerDecision,
  draft: boolean,
) {
  const changes = {
    pendingMessageId: null,
    sources: decision.citations,
    lastAssistantAnswerAt: draft ? null : new Date(),
    rating: null,
    ...(!draft && { turnCount: sql`${involvements.turnCount}+1` }),
  };
  if (turn.involvement) {
    await db
      .update(involvements)
      .set(changes)
      .where(eq(involvements.id, turn.involvement.id));
  } else {
    await db.insert(involvements).values({
      ...changes,
      turnCount: draft ? 0 : 1,
      triggeredBy: "first_touch",
      conversationId,
    });
  }
}
