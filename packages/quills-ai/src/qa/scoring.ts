import {
  qaEvaluationInputSchema,
  type QaAggregateMetrics,
  type QaChannelMetrics,
  type QaCriterion,
  type QaCriterionBreakdown,
  type QaCriterionMetrics,
  type QaCriterionScore,
  type QaEvalCasePayload,
  type QaEvaluationInput,
  type QaEvaluationRecord,
  type QaRubricScoreResult,
} from "./schemas.js";

const DEFAULT_OVERALL_PASS_THRESHOLD = 70;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(100, score));
}

function evaluateCriterion(
  criterion: QaCriterion,
  scoreEntry: QaCriterionScore | undefined,
): QaCriterionBreakdown {
  if (!scoreEntry) {
    return {
      criterionId: criterion.id,
      name: criterion.name,
      weight: criterion.weight,
      passThreshold: criterion.passThreshold,
      critical: Boolean(criterion.critical),
      score: 0,
      passed: false,
      rationale: "Missing criterion evaluation",
    };
  }

  const score = clampScore(scoreEntry.score);
  const passed = scoreEntry.passed && score >= criterion.passThreshold;
  return {
    criterionId: criterion.id,
    name: criterion.name,
    weight: criterion.weight,
    passThreshold: criterion.passThreshold,
    critical: Boolean(criterion.critical),
    score,
    passed,
    rationale: scoreEntry.rationale,
    ...(scoreEntry.evidenceQuote !== undefined
      ? { evidenceQuote: scoreEntry.evidenceQuote }
      : {}),
  };
}

/**
 * Computes weighted rubric score (0..100) and enforces critical criterion failures:
 * if any critical criterion fails, overall `passed` is strictly `false`.
 */
export function scoreConversationRubric(
  criteria: readonly QaCriterion[],
  scores: readonly QaCriterionScore[],
  overallPassThreshold = DEFAULT_OVERALL_PASS_THRESHOLD,
): QaRubricScoreResult {
  const scoreById = new Map<string, QaCriterionScore>();
  for (const entry of scores) {
    scoreById.set(entry.criterionId, entry);
  }

  let weightedSum = 0;
  let totalWeight = 0;
  const failedCriticalIds: string[] = [];
  const breakdown: QaCriterionBreakdown[] = [];

  for (const criterion of criteria) {
    const item = evaluateCriterion(criterion, scoreById.get(criterion.id));
    breakdown.push(item);
    weightedSum += item.score * criterion.weight;
    totalWeight += criterion.weight;
    if (item.critical && !item.passed) {
      failedCriticalIds.push(item.criterionId);
    }
  }

  const overallScore =
    totalWeight > 0 ? roundTo(weightedSum / totalWeight, 2) : 0;
  const threshold = clampScore(overallPassThreshold);
  const passed =
    criteria.length > 0 &&
    failedCriticalIds.length === 0 &&
    overallScore >= threshold;
  const hasAnyFailure = breakdown.some((item) => !item.passed);
  const flaggedForReview =
    !passed || failedCriticalIds.length > 0 || hasAnyFailure;

  return {
    overallScore,
    passed,
    failedCriticalIds,
    flaggedForReview,
    breakdown,
  };
}

type ChannelAccumulator = {
  total: number;
  passed: number;
  scoreSum: number;
  flaggedCount: number;
};

type CriterionAccumulator = {
  criterionId: string;
  name?: string;
  total: number;
  passed: number;
  scoreSum: number;
};

function accumulateCriterion(
  map: Map<string, CriterionAccumulator>,
  item: { criterionId: string; name?: string; score: number; passed: boolean },
): void {
  const current = map.get(item.criterionId) ?? {
    criterionId: item.criterionId,
    name: item.name,
    total: 0,
    passed: 0,
    scoreSum: 0,
  };
  current.total += 1;
  current.passed += item.passed ? 1 : 0;
  current.scoreSum += clampScore(item.score);
  if (!current.name && item.name) {
    current.name = item.name;
  }
  map.set(item.criterionId, current);
}

function accumulateChannel(
  map: Map<string, ChannelAccumulator>,
  channel: string,
  score: number,
  passed: boolean,
  flagged: boolean,
): void {
  const current = map.get(channel) ?? {
    total: 0,
    passed: 0,
    scoreSum: 0,
    flaggedCount: 0,
  };
  current.total += 1;
  current.passed += passed ? 1 : 0;
  current.scoreSum += score;
  current.flaggedCount += flagged ? 1 : 0;
  map.set(channel, current);
}

function finalizeChannelMetrics(
  channelMap: Map<string, ChannelAccumulator>,
): Record<string, QaChannelMetrics> {
  const byChannel: Record<string, QaChannelMetrics> = {};
  for (const [channel, acc] of channelMap.entries()) {
    byChannel[channel] = {
      total: acc.total,
      passed: acc.passed,
      passRate: roundTo(acc.passed / acc.total, 4),
      averageScore: roundTo(acc.scoreSum / acc.total, 2),
      flaggedCount: acc.flaggedCount,
    };
  }
  return byChannel;
}

function finalizeCriterionMetrics(
  criterionMap: Map<string, CriterionAccumulator>,
): Record<string, QaCriterionMetrics> {
  const byCriterion: Record<string, QaCriterionMetrics> = {};
  for (const [id, acc] of criterionMap.entries()) {
    byCriterion[id] = {
      criterionId: acc.criterionId,
      ...(acc.name ? { name: acc.name } : {}),
      total: acc.total,
      passed: acc.passed,
      passRate: roundTo(acc.passed / acc.total, 4),
      averageScore: roundTo(acc.scoreSum / acc.total, 2),
    };
  }
  return byCriterion;
}

/**
 * Aggregates QA evaluation results across channels and criteria.
 */
export function aggregateQaMetrics(
  evaluations: readonly QaEvaluationRecord[],
): QaAggregateMetrics {
  const totalEvaluations = evaluations.length;
  if (totalEvaluations === 0) {
    return {
      totalEvaluations: 0,
      passRate: 0,
      averageScore: 0,
      flaggedCount: 0,
      byChannel: {},
      byCriterion: {},
    };
  }

  let passedCount = 0;
  let scoreSum = 0;
  let flaggedCount = 0;
  const channelMap = new Map<string, ChannelAccumulator>();
  const criterionMap = new Map<string, CriterionAccumulator>();

  for (const evaluation of evaluations) {
    const score = clampScore(evaluation.overallScore);
    const flagged = Boolean(evaluation.flaggedForReview ?? !evaluation.passed);
    passedCount += evaluation.passed ? 1 : 0;
    scoreSum += score;
    flaggedCount += flagged ? 1 : 0;

    const channel = evaluation.channel?.trim() || "unknown";
    accumulateChannel(channelMap, channel, score, evaluation.passed, flagged);

    const items = evaluation.breakdown ?? evaluation.scores ?? [];
    for (const item of items) {
      accumulateCriterion(criterionMap, item);
    }
  }

  return {
    totalEvaluations,
    passRate: roundTo(passedCount / totalEvaluations, 4),
    averageScore: roundTo(scoreSum / totalEvaluations, 2),
    flaggedCount,
    byChannel: finalizeChannelMetrics(channelMap),
    byCriterion: finalizeCriterionMetrics(criterionMap),
  };
}

function buildExpectedBehaviorText(
  explicitExpected: string | undefined,
  failedItems: readonly QaCriterionBreakdown[],
): string {
  if (explicitExpected?.trim()) {
    return explicitExpected.trim();
  }
  if (failedItems.length === 0) {
    return "Maintain rubric compliance across all criteria.";
  }
  const names = failedItems.map((item) => item.name).join(", ");
  return `Satisfy failed QA criteria: ${names}.`;
}

function collectEvalCaseTags(
  channel: string,
  extraTags: readonly string[] | undefined,
  hasCriticalFailure: boolean,
): string[] {
  const tagSet = new Set<string>([
    "qa-regression",
    `channel:${channel}`,
    ...(extraTags ?? []),
  ]);
  if (hasCriticalFailure) {
    tagSet.add("critical-failure");
  }
  return [...tagSet].sort();
}

function summarizeFailures(failedItems: readonly QaCriterionBreakdown[]): {
  failedCriterionIds: string[];
  evidenceQuotes: string[];
  mustAvoidFailureReasons: string[];
  labelCriteria: string;
} {
  const failedCriterionIds = failedItems.map((item) => item.criterionId).sort();
  const evidenceQuotes = failedItems
    .map((item) => item.evidenceQuote?.trim())
    .filter((quote): quote is string => Boolean(quote));
  const mustAvoidFailureReasons = failedItems
    .map((item) => `${item.name}: ${item.rationale.trim()}`)
    .filter((line) => line.length > 0);
  const labelCriteria =
    failedItems.length > 0
      ? failedItems.map((item) => item.name).join(", ")
      : "QA Review";

  return {
    failedCriterionIds,
    evidenceQuotes,
    mustAvoidFailureReasons,
    labelCriteria,
  };
}

/**
 * Converts a flagged/failed QA evaluation into a deterministic regression test case
 * payload for "Add to Eval Suite".
 */
export function buildEvalCaseFromQaEvaluation(
  input: QaEvaluationInput,
): QaEvalCasePayload {
  const parsed = qaEvaluationInputSchema.parse(input);
  const scored = scoreConversationRubric(
    parsed.criteria,
    parsed.scores,
    parsed.overallPassThreshold,
  );

  const failedItems = scored.breakdown.filter((item) => !item.passed);
  const summary = summarizeFailures(failedItems);
  const suffix =
    summary.failedCriterionIds.length > 0
      ? summary.failedCriterionIds.join("_")
      : "review";

  return {
    caseKey: `qa:${parsed.conversationId}:${suffix}`,
    source: "qa_evaluation",
    conversationId: parsed.conversationId,
    ...(parsed.evaluationId ? { evaluationId: parsed.evaluationId } : {}),
    channel: parsed.channel,
    name: `QA regression (${parsed.conversationId}): ${summary.labelCriteria}`,
    input: {
      customerMessage: parsed.customerPrompt.trim(),
      failingAssistantReply: parsed.assistantReply.trim(),
    },
    assertions: {
      minOverallScore: parsed.overallPassThreshold,
      requiredCriteriaIds: parsed.criteria.map((c) => c.id),
      criticalCriteriaIds: parsed.criteria
        .filter((c) => c.critical)
        .map((c) => c.id),
      mustAvoidFailureReasons: summary.mustAvoidFailureReasons,
      expectedBehavior: buildExpectedBehaviorText(
        parsed.expectedBehavior,
        failedItems,
      ),
    },
    metadata: {
      originalScore: scored.overallScore,
      originalPassed: scored.passed,
      failedCriterionIds: summary.failedCriterionIds,
      failedCriticalIds: scored.failedCriticalIds,
      evidenceQuotes: summary.evidenceQuotes,
    },
    tags: collectEvalCaseTags(
      parsed.channel,
      parsed.tags,
      scored.failedCriticalIds.length > 0,
    ),
  };
}
