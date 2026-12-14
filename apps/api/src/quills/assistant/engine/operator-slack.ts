import { and, eq } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import {
  operatorMessages,
  operatorThreads,
} from "../../../database/quills/schema/operator";
import type {
  OperationalOverview,
  OperatorEvidenceRef,
} from "../operator-schema";
import {
  answerOperatorQuestion,
  loadOperationalOverview,
} from "../operator-tools";

const MENTION_PATTERN = /<@[A-Z0-9]+>/gi;
const OPERATOR_PREFIX_PATTERN = /^(?:ops|operator)(?:\s+|$)/i;
const OPERATOR_KEYWORD_PATTERN =
  /\b(?:ops\s+spikes?|qa\s+report|pending\s+proposals?)\b/i;

/** Escapes Slack mrkdwn control characters so data text cannot inject mentions or links. */
function escapeMrkdwn(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeSlackPrompt(raw: string): string {
  return raw.replace(MENTION_PATTERN, "").replace(/\s+/g, " ").trim();
}

/**
 * Returns true when a Slack message asks for Operator analytics, spike checks,
 * QA reports, or pending proposal summaries.
 */
export function isOperatorSlackPrompt(text: string): boolean {
  const cleaned = normalizeSlackPrompt(text);
  if (!cleaned) return false;
  return (
    OPERATOR_PREFIX_PATTERN.test(cleaned) ||
    OPERATOR_KEYWORD_PATTERN.test(cleaned)
  );
}

function formatSlackBriefing(overview: OperationalOverview): string {
  const s = overview.summary;
  const escPct = (s.escalationRate * 100).toFixed(1);
  const qaText = s.averageQaScore !== null ? `${s.averageQaScore}/100` : "n/a";
  const sections = [
    `*Operator Briefing (last ${overview.windowDays}d)*`,
    `• Conversations: *${s.conversations}* · AI involvements: *${s.aiInvolvements}* · Escalations: *${s.escalations}* (${escPct}%) · Avg QA: *${qaText}*`,
    `• Backlog: *${s.flaggedQaCount}* flagged QA (${s.failedQaCount} failed) · *${s.pendingKnowledgeSuggestions}* knowledge gaps · *${s.pendingFeedbackSignals}* feedback signals · *${s.pendingProposals}* pending proposals`,
  ];
  if (overview.spikes.length > 0) {
    const spikeLines = overview.spikes.map(
      (sp) =>
        `  - \`${escapeMrkdwn(sp.severity.toUpperCase())}\` ${escapeMrkdwn(sp.summary)}`,
    );
    sections.push(`*Active Spikes*\n${spikeLines.join("\n")}`);
  }
  if (overview.priorities.length > 0) {
    const prioLines = overview.priorities
      .slice(0, 3)
      .map(
        (p, idx) =>
          `  ${idx + 1}. *${escapeMrkdwn(p.title)}* — ${escapeMrkdwn(p.summary)}`,
      );
    sections.push(`*Top Priorities*\n${prioLines.join("\n")}`);
  }
  sections.push(
    "_Read-only Slack briefing · Review and approve config proposals in the web Operator console._",
  );
  return sections.join("\n");
}

async function logSlackThread(
  db: Database,
  actor: QuillsActor,
  input: {
    question: string;
    channelRef: string;
    reply: string;
    evidence: OperatorEvidenceRef[];
  },
): Promise<string | null> {
  const ref = input.channelRef.slice(0, 200);
  const [existing] = await db
    .select({ id: operatorThreads.id })
    .from(operatorThreads)
    .where(
      and(
        eq(operatorThreads.source, "slack"),
        eq(operatorThreads.externalChannelRef, ref),
      ),
    )
    .limit(1);
  if (existing) return existing.id;

  const [thread] = await db
    .insert(operatorThreads)
    .values({
      title: input.question.slice(0, 80),
      source: "slack",
      externalChannelRef: ref,
      createdByPrincipalId: actor.principalId,
    })
    .returning({ id: operatorThreads.id });
  if (!thread) return null;
  await db.insert(operatorMessages).values([
    {
      threadId: thread.id,
      role: "user",
      content: input.question.slice(0, 4000),
      evidence: [],
      authorPrincipalId: actor.principalId,
    },
    {
      threadId: thread.id,
      role: "operator",
      content: input.reply,
      evidence: input.evidence,
      authorPrincipalId: null,
    },
  ]);
  return thread.id;
}

export type HandleOperatorSlackInput = {
  text: string;
  channelRef?: string | null;
  /** Optional caller actions; Slack handling is strictly read-only unless `create` is present for thread logging. */
  callerActions?: ReadonlySet<string>;
};

export type HandleOperatorSlackResult = {
  text: string;
  overview: Awaited<ReturnType<typeof loadOperationalOverview>>;
  evidence: OperatorEvidenceRef[];
  threadId: string | null;
};

/**
 * Answers an Operator prompt from Slack with a grounded mrkdwn summary.
 * Strictly read-only unless callerActions includes `"create"` (which may log a Slack thread row);
 * NEVER mutates production KB articles, agent skills, or guidance rules from Slack.
 */
export async function handleOperatorSlackPrompt(
  db: Database,
  actor: QuillsActor,
  input: HandleOperatorSlackInput,
): Promise<HandleOperatorSlackResult> {
  const cleaned = normalizeSlackPrompt(input.text);
  const question =
    cleaned.replace(OPERATOR_PREFIX_PATTERN, "").trim() ||
    "Summarize operational health, spikes, QA report, and pending proposals.";

  const answer = await answerOperatorQuestion(db, actor, { question });
  const text = formatSlackBriefing(answer.overview);
  const threadId =
    input.callerActions?.has("create") && input.channelRef
      ? await logSlackThread(db, actor, {
          question,
          channelRef: input.channelRef,
          reply: answer.reply,
          evidence: answer.evidence,
        })
      : null;

  return {
    text,
    overview: answer.overview,
    evidence: answer.evidence,
    threadId,
  };
}
