import type {
  OperatorProposalAction,
  OperatorProposalTarget,
  OperatorSuggestedProposal,
} from "../../api/team/operator";

export type OperatorWindowDays = 7 | 14 | 30;

export const OPERATOR_WINDOWS: readonly OperatorWindowDays[] = [7, 14, 30];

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
