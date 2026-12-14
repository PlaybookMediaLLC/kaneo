import type {
  OperatorProposalAction,
  OperatorProposalTarget,
} from "../../api/team/operator";
import type { PortalProblem } from "../../core/types";
import type { ParsedEvidenceRef, ProposalDraftSeed } from "./operator-types";

export type GuidanceAgentScope = "agent" | "copilot";

export interface ProposalFormState {
  targetType: OperatorProposalTarget;
  action: OperatorProposalAction;
  targetId: string;
  title: string;
  rationale: string;
  kbTitle: string;
  kbDescription: string;
  kbContent: string;
  kbPublished: boolean;
  skillName: string;
  skillWhenToUse: string;
  skillInstructions: string;
  skillEnabled: boolean;
  guidanceName: string;
  guidanceAppliesWhen: string;
  guidanceInstruction: string;
  guidanceAgent: GuidanceAgentScope;
  guidanceEnabled: boolean;
  threadId?: string;
  evidenceRefs: ParsedEvidenceRef[];
}

export type ProposalDiffPayload = Record<
  string,
  | string
  | number
  | boolean
  | null
  | string[]
  | { agent: boolean; copilot: boolean }
>;

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === "string" ? value : "";
}

function readBool(
  source: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  const value = source[key];
  return typeof value === "boolean" ? value : fallback;
}

export function buildInitialProposalForm(
  seed: ProposalDraftSeed | null,
): ProposalFormState {
  const diff = seed?.diffAfter ?? {};
  const agentVal =
    diff.agent === "agent" || diff.agent === "copilot" ? diff.agent : "agent";

  return {
    targetType: seed?.targetType ?? "kb_article",
    action: seed?.action ?? "create",
    targetId: "",
    title: seed?.title ?? "",
    rationale: seed?.rationale ?? "",
    kbTitle: readString(diff, "title"),
    kbDescription: readString(diff, "description"),
    kbContent: readString(diff, "content"),
    kbPublished: readBool(diff, "published", true),
    skillName: readString(diff, "name"),
    skillWhenToUse: readString(diff, "whenToUse"),
    skillInstructions: readString(diff, "instructions"),
    skillEnabled: readBool(diff, "enabled", true),
    guidanceName: readString(diff, "name"),
    guidanceAppliesWhen: readString(diff, "appliesWhen"),
    guidanceInstruction: readString(diff, "instruction"),
    guidanceAgent: agentVal,
    guidanceEnabled: readBool(diff, "enabled", true),
    threadId: seed?.threadId,
    evidenceRefs: seed?.evidenceRefs ?? [],
  };
}

function buildKbDiff(form: ProposalFormState): ProposalDiffPayload {
  if (form.action === "disable") return { published: false };
  const diff: ProposalDiffPayload = {};
  if (form.kbTitle.trim()) diff.title = form.kbTitle.trim();
  if (form.kbContent.trim()) diff.content = form.kbContent.trim();
  if (form.kbDescription.trim()) diff.description = form.kbDescription.trim();
  if (form.action === "create" || Object.keys(diff).length === 0) {
    diff.published = form.kbPublished;
  }
  return diff;
}

function buildSkillDiff(form: ProposalFormState): ProposalDiffPayload {
  if (form.action === "disable") return { enabled: false };
  const diff: ProposalDiffPayload = {};
  if (form.skillName.trim()) diff.name = form.skillName.trim();
  if (form.skillWhenToUse.trim()) diff.whenToUse = form.skillWhenToUse.trim();
  if (form.skillInstructions.trim()) {
    diff.instructions = form.skillInstructions.trim();
  }
  if (form.action === "create" || Object.keys(diff).length === 0) {
    diff.enabled = form.skillEnabled;
  }
  return diff;
}

function buildGuidanceDiff(form: ProposalFormState): ProposalDiffPayload {
  if (form.action === "disable") return { enabled: false };
  const diff: ProposalDiffPayload = {};
  if (form.guidanceName.trim()) diff.name = form.guidanceName.trim();
  if (form.guidanceAppliesWhen.trim()) {
    diff.appliesWhen = form.guidanceAppliesWhen.trim();
  }
  if (form.guidanceInstruction.trim()) {
    diff.instruction = form.guidanceInstruction.trim();
  }
  if (form.action === "create") {
    diff.agent = form.guidanceAgent;
    diff.enabled = form.guidanceEnabled;
  } else if (Object.keys(diff).length === 0) {
    diff.enabled = form.guidanceEnabled;
  }
  return diff;
}

export function buildProposalDiffAfter(
  form: ProposalFormState,
): ProposalDiffPayload {
  if (form.targetType === "kb_article") return buildKbDiff(form);
  if (form.targetType === "agent_skill") return buildSkillDiff(form);
  return buildGuidanceDiff(form);
}

function hasRequiredCreateFields(form: ProposalFormState): boolean {
  if (form.targetType === "kb_article") {
    return form.kbTitle.trim().length > 0 && form.kbContent.trim().length > 0;
  }
  if (form.targetType === "agent_skill") {
    return (
      form.skillName.trim().length > 0 &&
      form.skillWhenToUse.trim().length > 0 &&
      form.skillInstructions.trim().length > 0
    );
  }
  return (
    form.guidanceName.trim().length > 0 &&
    form.guidanceInstruction.trim().length > 0
  );
}

export function isProposalFormValid(form: ProposalFormState): boolean {
  if (!form.title.trim() || !form.rationale.trim()) return false;
  if (form.action !== "create" && !form.targetId.trim()) return false;
  if (form.action === "create") return hasRequiredCreateFields(form);
  return Object.keys(buildProposalDiffAfter(form)).length > 0;
}

export function getTargetIdPlaceholder(
  targetType: OperatorProposalTarget,
): string {
  if (targetType === "kb_article") return "article_01...";
  if (targetType === "agent_skill") return "skill_01...";
  return "assistant_guidance_01...";
}

export function resolveProposalErrorKey(
  error: unknown,
  targetType?: OperatorProposalTarget,
): string {
  const kind = (error as Partial<PortalProblem> | null)?.kind;
  if (kind === "noAccess") {
    return targetType === "kb_article"
      ? "operator.proposals.errors.noAccessKb"
      : "operator.proposals.errors.noAccessSettings";
  }
  if (kind === "conflict") return "operator.proposals.errors.conflict";
  if (kind === "notFound") return "operator.proposals.errors.notFound";
  if (kind === "invalid") return "operator.proposals.errors.invalid";
  return "operator.proposals.errors.generic";
}
