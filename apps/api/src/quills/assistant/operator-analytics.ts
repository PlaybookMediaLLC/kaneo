// Pure operational analytics synthesis and suggested-proposal detection for Operator.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import * as opAi from "@quills/ai/operator";
import type * as opDb from "../../database/quills/schema/operator";
import type {
  OperationalOverview,
  OperatorEvidenceRef,
  ProposalDiffObject,
  SuggestedProposal,
} from "./operator-schema";

const rate = (n: number, t: number) =>
  t > 0 ? Math.round((n / t) * 10_000) / 10_000 : 0;
const sum = <T>(xs: T[], f: (x: T) => number) =>
  xs.reduce((a, x) => a + f(x), 0);
const avg1 = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? Math.round((sum(v, (x) => x) / v.length) * 10) / 10 : null;
};

export type RawOperationalMetrics = {
  conv: { day: string; total: number }[];
  inv: { day: string; total: number; escalations: number }[];
  qa: {
    day: string;
    avgScore: number | null;
    flagged: number;
    failed: number;
  }[];
  signals: number;
  suggestions: number;
  proposals: number;
};

/** Computes daily buckets, summary totals, spikes, and ranked priorities from raw metrics. */
export function buildOperationalOverview(
  windowDays: number,
  labels: string[],
  m: RawOperationalMetrics,
): OperationalOverview {
  const cM = new Map(m.conv.map((r) => [r.day, r.total]));
  const iM = new Map(m.inv.map((r) => [r.day, r]));
  const qM = new Map(m.qa.map((r) => [r.day, r.avgScore]));
  const buckets = labels.map((date) => {
    const [conv, ai, esc] = [
      cM.get(date) ?? 0,
      iM.get(date)?.total ?? 0,
      iM.get(date)?.escalations ?? 0,
    ];
    return {
      date,
      conversations: conv,
      aiInvolvements: ai,
      escalations: esc,
      escalationRate: rate(esc, ai || conv),
      averageQaScore: qM.get(date) ?? null,
    };
  });
  const [convTot, aiTot, escTot, failedQaCount] = [
    sum(m.conv, (r) => r.total),
    sum(m.inv, (r) => r.total),
    sum(m.inv, (r) => r.escalations),
    sum(m.qa, (r) => r.failed),
  ];
  const summary = {
    conversations: convTot,
    aiInvolvements: aiTot,
    escalations: escTot,
    escalationRate: rate(escTot, aiTot || convTot),
    flaggedQaCount: sum(m.qa, (r) => r.flagged),
    failedQaCount,
    pendingFeedbackSignals: m.signals,
    pendingKnowledgeSuggestions: m.suggestions,
    pendingProposals: m.proposals,
    averageQaScore: avg1(m.qa.map((r) => r.avgScore)),
  };
  const tB = buckets.map((b) => ({
    label: b.date,
    volume: b.conversations,
    escalations: b.escalations,
    escalationRate: b.escalationRate,
    averageQaScore: b.averageQaScore ?? undefined,
  }));
  const spikes = opAi.detectOperationalSpikes(tB, {
    recentWindowSize: windowDays >= 6 ? 2 : 1,
  });
  const priorities = opAi.rankOperationalPriorities({
    spikes,
    pendingSignals: m.signals,
    knowledgeGaps: m.suggestions,
    failedQaCount,
  });
  return { windowDays, summary, buckets, spikes, priorities };
}

const kbIntentRe =
  /(help center|kb article|draft article|knowledge gap|update docs)/i;

/** Detects actionable config-improvement intent and returns a reviewable draft (never mutates). */
export function detectSuggestedProposal(
  q: string,
  o: OperationalOverview,
  ev: OperatorEvidenceRef[],
): SuggestedProposal | null {
  const evidenceRefs = ev.slice(0, 3);
  const m = o.summary;
  const rationale = `${m.flaggedQaCount} flagged QA, ${m.pendingKnowledgeSuggestions} gaps, ${(m.escalationRate * 100).toFixed(1)}% escalations (${o.windowDays}d).`;
  const mk = (
    targetType: opDb.OperatorProposalTargetType,
    title: string,
    diffAfter: ProposalDiffObject,
  ): SuggestedProposal => ({
    targetType,
    action: "create",
    title,
    rationale,
    diffAfter,
    evidenceRefs,
  });
  if (/\bskill\b/i.test(q))
    return mk("agent_skill", "Draft escalation triage skill", {
      name: "Escalation triage",
      whenToUse: "handoff",
      instructions: "Cite verified help article first.",
    });
  if (/\bguidance\b/i.test(q))
    return mk("assistant_guidance", "Tighten QA-grounded guidance", {
      name: "Verify policy",
      instruction: "Quote verified help docs or hand off.",
    });
  if (!kbIntentRe.test(q)) return null;
  const gap = evidenceRefs.find((e) => e.kind === "knowledge_suggestion");
  const title = gap ? `Cover ${gap.label}` : "Draft help center FAQ article";
  return mk("kb_article", title, {
    title: gap?.detail ?? gap?.label ?? "Operational FAQ",
    content: "## Overview\n\nVerified steps.",
  });
}
