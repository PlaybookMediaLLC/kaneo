import type {
  OperatorMessageItem,
  OperatorPriorityItem,
  OperatorProposalAction,
  OperatorProposalStatus,
  OperatorProposalTarget,
  OperatorSpikeItem,
  OperatorSuggestedProposal,
  OperatorThreadItem,
} from "./operator-api-types";

export type OperatorWindowDays = 7 | 14 | 30;

export const OPERATOR_WINDOWS: readonly OperatorWindowDays[] = [7, 14, 30];

export const OPERATOR_WINDOW_KEY: Record<OperatorWindowDays, string> = {
  7: "operator.window.7d",
  14: "operator.window.14d",
  30: "operator.window.30d",
};

export const OPERATOR_SPIKE_SEVERITY_KEY: Record<
  OperatorSpikeItem["severity"],
  string
> = {
  critical: "operator.spikes.severity.critical",
  warning: "operator.spikes.severity.warning",
  info: "operator.spikes.severity.info",
};

export const OPERATOR_SPIKE_METRIC_KEY: Record<
  OperatorSpikeItem["metric"],
  string
> = {
  volume: "operator.spikes.metric.volume",
  escalation_rate: "operator.spikes.metric.escalation_rate",
  qa_score_drop: "operator.spikes.metric.qa_score_drop",
};

export const OPERATOR_PRIORITY_CATEGORY_KEY: Record<
  OperatorPriorityItem["category"],
  string
> = {
  spike: "operator.priorities.category.spike",
  failed_qa: "operator.priorities.category.failed_qa",
  knowledge_gap: "operator.priorities.category.knowledge_gap",
  pending_signal: "operator.priorities.category.pending_signal",
};

export const OPERATOR_CHAT_SOURCE_KEY: Record<
  OperatorThreadItem["source"],
  string
> = {
  web: "operator.chat.sources.web",
  slack: "operator.chat.sources.slack",
};

export const OPERATOR_CHAT_ROLE_KEY: Record<
  OperatorMessageItem["role"],
  string
> = {
  user: "operator.chat.roles.user",
  operator: "operator.chat.roles.operator",
};

export const EVIDENCE_KINDS = [
  "qa_evaluation",
  "feedback_signal",
  "knowledge_suggestion",
  "spike",
  "conversation",
  "kb_article",
  "agent_skill",
  "assistant_guidance",
] as const;

export type OperatorEvidenceKind = (typeof EVIDENCE_KINDS)[number];

export const OPERATOR_EVIDENCE_KIND_KEY: Record<OperatorEvidenceKind, string> =
  {
    qa_evaluation: "operator.evidence.kind.qa_evaluation",
    feedback_signal: "operator.evidence.kind.feedback_signal",
    knowledge_suggestion: "operator.evidence.kind.knowledge_suggestion",
    spike: "operator.evidence.kind.spike",
    conversation: "operator.evidence.kind.conversation",
    kb_article: "operator.evidence.kind.kb_article",
    agent_skill: "operator.evidence.kind.agent_skill",
    assistant_guidance: "operator.evidence.kind.assistant_guidance",
  };

export const OPERATOR_PROPOSAL_STATUS_KEY: Record<
  "all" | OperatorProposalStatus,
  string
> = {
  all: "operator.proposals.statuses.all",
  pending: "operator.proposals.statuses.pending",
  applied: "operator.proposals.statuses.applied",
  rejected: "operator.proposals.statuses.rejected",
  superseded: "operator.proposals.statuses.superseded",
};

export const OPERATOR_PROPOSAL_TARGET_KEY: Record<
  "all" | OperatorProposalTarget,
  string
> = {
  all: "operator.proposals.targets.all",
  kb_article: "operator.proposals.targets.kb_article",
  agent_skill: "operator.proposals.targets.agent_skill",
  assistant_guidance: "operator.proposals.targets.assistant_guidance",
};

export const OPERATOR_PROPOSAL_ACTION_KEY: Record<
  OperatorProposalAction,
  string
> = {
  create: "operator.proposals.actions.create",
  update: "operator.proposals.actions.update",
  disable: "operator.proposals.actions.disable",
};

export interface ParsedEvidenceRef {
  kind: OperatorEvidenceKind;
  id: string;
  label: string;
  detail?: string;
}

export interface ProposalDraftSeed {
  threadId?: string;
  targetType: OperatorProposalTarget;
  action: OperatorProposalAction;
  title: string;
  rationale: string;
  diffAfter: Record<string, unknown>;
  evidenceRefs?: ParsedEvidenceRef[];
}

const EVIDENCE_KIND_SET = new Set<string>(EVIDENCE_KINDS);

function isEvidenceKind(value: string): value is OperatorEvidenceKind {
  return EVIDENCE_KIND_SET.has(value);
}

export function parseEvidenceRefs(
  rawList: readonly Record<string, unknown>[],
): ParsedEvidenceRef[] {
  const refs: ParsedEvidenceRef[] = [];
  for (const item of rawList) {
    const kind = typeof item.kind === "string" ? item.kind : "";
    const id = typeof item.id === "string" ? item.id : "";
    const label = typeof item.label === "string" ? item.label : "";
    if (!isEvidenceKind(kind) || !id || !label) continue;
    const detail = typeof item.detail === "string" ? item.detail : undefined;
    refs.push(detail ? { kind, id, label, detail } : { kind, id, label });
  }
  return refs;
}

export function seedFromSuggestedProposal(
  suggested: OperatorSuggestedProposal,
  threadId?: string,
): ProposalDraftSeed {
  return {
    ...(threadId ? { threadId } : {}),
    targetType: suggested.targetType,
    action: suggested.action,
    title: suggested.title,
    rationale: suggested.rationale,
    diffAfter: suggested.diffAfter,
    evidenceRefs: parseEvidenceRefs(suggested.evidenceRefs),
  };
}

export function buildPrioritySeed(
  priority: OperatorPriorityItem,
): ProposalDraftSeed {
  const diffAfter =
    priority.suggestedTarget === "kb_article"
      ? { title: priority.title, content: `## Summary\n\n${priority.summary}` }
      : priority.suggestedTarget === "agent_skill"
        ? {
            name: priority.title.slice(0, 80),
            whenToUse: priority.summary.slice(0, 240),
            instructions: priority.summary,
          }
        : {
            name: priority.title.slice(0, 80),
            instruction: priority.summary.slice(0, 1000),
          };
  return {
    targetType: priority.suggestedTarget,
    action: priority.suggestedAction,
    title: priority.title,
    rationale: priority.summary,
    diffAfter,
  };
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDiffValue(value: unknown, emptyLabel: string): string {
  if (value === undefined || value === null || value === "") return emptyLabel;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return emptyLabel;
  }
}
