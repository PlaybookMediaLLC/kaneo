import { canonicalJsonStringify } from "../releases/hashing.js";
import type {
  OperatorPriorityItem,
  OperatorProposalAction,
  OperatorProposalDiff,
  OperatorProposalDiffEntry,
  OperatorProposalTarget,
  OperatorSpikeAlert,
  OperatorSpikeSeverity,
  RankOperationalPrioritiesInput,
} from "./schemas.js";

function toCount(value: number | readonly unknown[]): number {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }
  return value.length;
}

/**
 * Builds normalized field-level diff entries for reviewable PR-style operator proposals
 * targeting KB articles, agent skills, or assistant guidance rules.
 */
export function buildProposalDiff(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): OperatorProposalDiff {
  const beforeObj = before ?? {};
  const afterObj = after ?? {};
  const fields = [
    ...new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)]),
  ].sort();

  const entries: OperatorProposalDiffEntry[] = [];
  const changedFields: string[] = [];

  for (const field of fields) {
    const beforeVal = Object.prototype.hasOwnProperty.call(beforeObj, field)
      ? beforeObj[field]
      : undefined;
    const afterVal = Object.prototype.hasOwnProperty.call(afterObj, field)
      ? afterObj[field]
      : undefined;
    const changed =
      canonicalJsonStringify(beforeVal) !== canonicalJsonStringify(afterVal);

    entries.push({
      field,
      before: beforeVal,
      after: afterVal,
      changed,
    });
    if (changed) {
      changedFields.push(field);
    }
  }

  return {
    entries,
    changedFields,
    hasChanges: changedFields.length > 0,
  };
}

function mapSpikeTarget(spike: OperatorSpikeAlert): {
  target: OperatorProposalTarget;
  action: OperatorProposalAction;
  title: string;
} {
  if (spike.metric === "qa_score_drop") {
    return {
      target: "assistant_guidance",
      action: "update",
      title: `Investigate QA score drop (${spike.bucketLabel})`,
    };
  }
  if (spike.metric === "escalation_rate") {
    return {
      target: "agent_skill",
      action: "update",
      title: `Address escalation rate spike (${spike.bucketLabel})`,
    };
  }
  return {
    target: "kb_article",
    action: "create",
    title: `Cover support volume spike (${spike.bucketLabel})`,
  };
}

function spikeBaseScore(severity: OperatorSpikeSeverity): number {
  if (severity === "critical") return 95;
  if (severity === "warning") return 75;
  return 45;
}

function buildSpikePriority(
  spike: OperatorSpikeAlert,
  index: number,
): OperatorPriorityItem {
  const { target, action, title } = mapSpikeTarget(spike);
  const evidenceCount = Math.max(1, Math.round(Math.abs(spike.currentValue)));
  return {
    id: `spike:${spike.metric}:${spike.bucketLabel}:${index}`,
    category: "spike",
    severity: spike.severity,
    score: spikeBaseScore(spike.severity),
    title,
    suggestedTarget: target,
    suggestedAction: action,
    evidenceCount,
    summary: spike.summary,
  };
}

function buildFailedQaPriority(failedQa: number): OperatorPriorityItem | null {
  if (failedQa <= 0) return null;
  const severity: OperatorSpikeSeverity =
    failedQa >= 5 ? "critical" : failedQa >= 2 ? "warning" : "info";
  const suffix = failedQa === 1 ? "" : "s";
  return {
    id: "failed_qa",
    category: "failed_qa",
    severity,
    score: Math.min(92, 55 + failedQa * 6),
    title: `Remediate ${failedQa} failed QA evaluation${suffix}`,
    suggestedTarget: "assistant_guidance",
    suggestedAction: "update",
    evidenceCount: failedQa,
    summary: `${failedQa} recent conversation evaluation${suffix} failed QA rubric criteria.`,
  };
}

function buildKnowledgeGapPriority(gaps: number): OperatorPriorityItem | null {
  if (gaps <= 0) return null;
  const severity: OperatorSpikeSeverity =
    gaps >= 10 ? "critical" : gaps >= 3 ? "warning" : "info";
  const suffix = gaps === 1 ? "" : "s";
  return {
    id: "knowledge_gaps",
    category: "knowledge_gap",
    severity,
    score: Math.min(88, 45 + gaps * 5),
    title: `Fill ${gaps} uncovered knowledge gap${suffix}`,
    suggestedTarget: "kb_article",
    suggestedAction: "create",
    evidenceCount: gaps,
    summary: `${gaps} recurring customer question${suffix} lacked grounded knowledge coverage.`,
  };
}

function buildPendingSignalPriority(
  signals: number,
): OperatorPriorityItem | null {
  if (signals <= 0) return null;
  const severity: OperatorSpikeSeverity = signals >= 5 ? "warning" : "info";
  const suffix = signals === 1 ? "" : "s";
  return {
    id: "pending_signals",
    category: "pending_signal",
    severity,
    score: Math.min(72, 35 + signals * 4),
    title: `Review ${signals} pending teammate learning signal${suffix}`,
    suggestedTarget: "kb_article",
    suggestedAction: "update",
    evidenceCount: signals,
    summary: `${signals} closed-conversation learning signal${suffix} awaiting approval.`,
  };
}

/**
 * Produces prioritized operator recommendations with clear evidence counts.
 */
export function rankOperationalPriorities(
  input: RankOperationalPrioritiesInput,
): OperatorPriorityItem[] {
  const candidates: (OperatorPriorityItem | null)[] = [
    ...input.spikes.map((spike, i) => buildSpikePriority(spike, i)),
    buildFailedQaPriority(toCount(input.failedQaCount)),
    buildKnowledgeGapPriority(toCount(input.knowledgeGaps)),
    buildPendingSignalPriority(toCount(input.pendingSignals)),
  ];

  const items = candidates.filter(
    (item): item is OperatorPriorityItem => item !== null,
  );

  return items.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.evidenceCount !== a.evidenceCount) {
      return b.evidenceCount - a.evidenceCount;
    }
    return a.id.localeCompare(b.id);
  });
}
