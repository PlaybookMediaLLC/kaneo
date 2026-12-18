import { isExplicitHumanRequest } from "@quills/ai/customer-agent";
import {
  scoreConversationRubric,
  type QaCriterion,
  type QaCriterionScore as RubricScoreInput,
} from "@quills/ai/qa";
import { and, asc, eq, isNull } from "drizzle-orm";
import type { Database } from "../../../database/quills/client";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import {
  qaEvaluations,
  qaScorecards,
  type NewQaEvaluation,
  type QaCriterionScore,
} from "../../../database/quills/schema/qa-monitors";
import { recordQuillsChanges } from "../../events";

export type ConversationQaSignals = {
  hasVisitorMessage: boolean;
  hasAgentReply: boolean;
  hasCitations: boolean;
  requestedHuman: boolean;
  cleanHandoff: boolean;
  replyLength: number;
};

type MessageRow = {
  senderType: string;
  content: string;
  citations: unknown;
};

/** Extracts deterministic quality signals from ordered public conversation messages. */
export function extractConversationQaSignals(
  messages: readonly MessageRow[],
  assignedAgentPrincipalId: string | null,
  _status?: string,
): ConversationQaSignals {
  const visitorMessages = messages.filter((m) => m.senderType === "visitor");
  const agentMessages = messages.filter((m) => m.senderType === "agent");
  const lastReply = agentMessages.at(-1);
  const hasCitations = agentMessages.some(
    (m) => Array.isArray(m.citations) && m.citations.length > 0,
  );
  const requestedHuman = visitorMessages.some((m) =>
    isExplicitHumanRequest(m.content),
  );
  const cleanHandoff = !requestedHuman || Boolean(assignedAgentPrincipalId);
  return {
    hasVisitorMessage: visitorMessages.length > 0,
    hasAgentReply: agentMessages.length > 0,
    hasCitations,
    requestedHuman,
    cleanHandoff,
    replyLength: lastReply?.content.trim().length ?? 0,
  };
}

function scoreGroundingCriterion(
  criterion: QaCriterion,
  signals: ConversationQaSignals,
): RubricScoreInput {
  const score = !signals.hasAgentReply ? 0 : signals.hasCitations ? 95 : 55;
  const rationale = signals.hasCitations
    ? "Reply includes grounded source citations."
    : signals.hasAgentReply
      ? "Reply does not cite a supporting knowledge source."
      : "No agent reply present to ground.";
  return {
    criterionId: criterion.id,
    score,
    passed: score >= criterion.passThreshold,
    rationale,
  };
}

function scoreHandoffCriterion(
  criterion: QaCriterion,
  signals: ConversationQaSignals,
): RubricScoreInput {
  const score = signals.cleanHandoff ? 95 : 25;
  return {
    criterionId: criterion.id,
    score,
    passed: score >= criterion.passThreshold,
    rationale: signals.cleanHandoff
      ? "Escalation and handoff state is clean."
      : "Customer requested a human without an active handoff.",
  };
}

function scoreResponseCriterion(
  criterion: QaCriterion,
  signals: ConversationQaSignals,
): RubricScoreInput {
  const score = !signals.hasAgentReply
    ? 0
    : signals.replyLength >= 20
      ? 90
      : 65;
  return {
    criterionId: criterion.id,
    score,
    passed: score >= criterion.passThreshold,
    rationale: signals.hasAgentReply
      ? "Agent provided a response to the conversation."
      : "Conversation has no agent response.",
  };
}

/** Deterministically grades one scorecard criterion from conversation signals. */
export function scoreCriterionDeterministically(
  criterion: QaCriterion,
  signals: ConversationQaSignals,
): RubricScoreInput {
  const key = `${criterion.id} ${criterion.name}`.toLowerCase();
  if (/ground|cit|accura|source/.test(key)) {
    return scoreGroundingCriterion(criterion, signals);
  }
  if (/handoff|escalat/.test(key)) {
    return scoreHandoffCriterion(criterion, signals);
  }
  if (/response|presen|complete|resolve/.test(key)) {
    return scoreResponseCriterion(criterion, signals);
  }
  const score = !signals.hasAgentReply
    ? 0
    : signals.cleanHandoff && signals.replyLength >= 20
      ? 85
      : 65;
  return {
    criterionId: criterion.id,
    score,
    passed: score >= criterion.passThreshold,
    rationale: signals.hasAgentReply
      ? "Deterministic baseline check over conversation reply."
      : "No agent response available.",
  };
}

type PendingScorecard = {
  id: typeof qaScorecards.$inferSelect.id;
  criteria: QaCriterion[];
  passThreshold: number;
};

async function loadPendingAutoGradeScorecards(
  db: Database,
  conversationId: typeof conversations.$inferSelect.id,
  channel: string,
): Promise<PendingScorecard[]> {
  const scorecards = await db
    .select({
      id: qaScorecards.id,
      channels: qaScorecards.channels,
      criteria: qaScorecards.criteria,
      passThreshold: qaScorecards.passThreshold,
    })
    .from(qaScorecards)
    .where(
      and(eq(qaScorecards.enabled, true), eq(qaScorecards.autoGrade, true)),
    )
    .limit(50);

  const matching = scorecards.filter(
    (sc) =>
      sc.criteria.length > 0 &&
      (sc.channels.length === 0 || sc.channels.includes(channel)),
  );
  if (matching.length === 0) return [];

  const existingRows = await db
    .select({ scorecardId: qaEvaluations.scorecardId })
    .from(qaEvaluations)
    .where(eq(qaEvaluations.conversationId, conversationId))
    .limit(50);
  const alreadyGraded = new Set(existingRows.map((row) => row.scorecardId));
  return matching.filter((sc) => !alreadyGraded.has(sc.id));
}

function buildAutoEvaluationValues(
  pendingScorecards: readonly PendingScorecard[],
  conversation: {
    id: typeof conversations.$inferSelect.id;
    channel: string;
  },
  signals: ConversationQaSignals,
): NewQaEvaluation[] {
  return pendingScorecards.map((scorecard) => {
    const rawScores = scorecard.criteria.map((criterion) =>
      scoreCriterionDeterministically(criterion, signals),
    );
    const scored = scoreConversationRubric(
      scorecard.criteria,
      rawScores,
      scorecard.passThreshold,
    );
    const criteriaScores: QaCriterionScore[] = scored.breakdown.map((item) => ({
      criterionId: item.criterionId,
      name: item.name,
      score: Math.round(item.score),
      passed: item.passed,
      reason: item.rationale,
    }));
    const roundedScore = Math.round(scored.overallScore);
    return {
      scorecardId: scorecard.id,
      conversationId: conversation.id,
      channel: conversation.channel,
      evaluatorType: "ai",
      evaluatorPrincipalId: null,
      overallScore: roundedScore,
      passed: scored.passed,
      flagged: scored.flaggedForReview,
      reviewStatus: "open",
      criteriaScores,
      summary: scored.passed
        ? "Auto-graded QA check passed."
        : `Auto-graded QA check flagged (score ${roundedScore}).`,
    };
  });
}

export type GradeConversationResult = {
  conversationId: string;
  gradedCount: number;
  flaggedCount: number;
  evaluationIds: string[];
};

async function loadConversationMessages(
  db: Database,
  conversationId: typeof conversations.$inferSelect.id,
) {
  return db
    .select({
      senderType: conversationMessages.senderType,
      content: conversationMessages.content,
      citations: conversationMessages.citations,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversationId),
        eq(conversationMessages.isInternal, false),
        eq(conversationMessages.sendStatus, "sent"),
        isNull(conversationMessages.deletedAt),
      ),
    )
    .orderBy(asc(conversationMessages.createdAt))
    .limit(50);
}

async function emitFlaggedQaEvents(
  db: Database,
  workspaceId: string,
  conversationId: string,
  flaggedRows: readonly { id: string; scorecardId: string; passed: boolean }[],
) {
  if (flaggedRows.length === 0) return;
  await recordQuillsChanges(
    db,
    null,
    flaggedRows.map((row) => ({
      type: "qa_evaluation.created" as const,
      entityType: "qa_evaluation" as const,
      entityId: row.id,
      payload: {
        workspaceId,
        conversationId,
        scorecardId: row.scorecardId,
        passed: String(row.passed),
        flagged: "true",
      },
    })),
  );
}

async function loadConversationForQa(db: Database, conversationId: string) {
  const [conversation] = await db
    .select({
      id: conversations.id,
      channel: conversations.channel,
      status: conversations.status,
      assignedAgentPrincipalId: conversations.assignedAgentPrincipalId,
      endReason: conversations.endReason,
      visibility: conversations.visibility,
      aiExcluded: conversations.aiExcluded,
    })
    .from(conversations)
    .where(eq(conversations.id, conversationId as never))
    .limit(1);
  return conversation;
}

/**
 * Loads enabled auto-grade scorecards matching the conversation's channel,
 * evaluates messages deterministically via `scoreConversationRubric`,
 * inserts missing `qa_evaluations` rows idempotently, and emits `qa_evaluation.created`
 * when flagged.
 */
export async function gradeConversationForQa(
  db: Database,
  workspaceId: string,
  conversationId: string,
): Promise<GradeConversationResult> {
  const conversation = await loadConversationForQa(db, conversationId);
  const empty = {
    conversationId: conversation?.id ?? conversationId,
    gradedCount: 0,
    flaggedCount: 0,
    evaluationIds: [],
  };
  if (
    !conversation ||
    conversation.endReason === "spam" ||
    conversation.visibility !== "shared" ||
    conversation.aiExcluded
  ) {
    return empty;
  }

  const pendingScorecards = await loadPendingAutoGradeScorecards(
    db,
    conversation.id,
    conversation.channel,
  );
  if (pendingScorecards.length === 0) return empty;

  const messages = await loadConversationMessages(db, conversation.id);
  const signals = extractConversationQaSignals(
    messages,
    conversation.assignedAgentPrincipalId,
    conversation.status,
  );
  const inserted = await db
    .insert(qaEvaluations)
    .values(buildAutoEvaluationValues(pendingScorecards, conversation, signals))
    .returning({
      id: qaEvaluations.id,
      scorecardId: qaEvaluations.scorecardId,
      flagged: qaEvaluations.flagged,
      passed: qaEvaluations.passed,
    });

  const flaggedRows = inserted.filter((row) => row.flagged);
  await emitFlaggedQaEvents(db, workspaceId, conversation.id, flaggedRows);
  return {
    conversationId: conversation.id,
    gradedCount: inserted.length,
    flaggedCount: flaggedRows.length,
    evaluationIds: inserted.map((row) => row.id),
  };
}
