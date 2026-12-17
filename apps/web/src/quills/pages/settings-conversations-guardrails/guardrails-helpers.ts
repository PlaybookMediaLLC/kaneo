import type {
  DeclineTopicDraft,
  DeclineTopicItem,
  DeclineTopicPolicy,
  GuidanceRuleDraft,
  GuidanceRuleItem,
} from "./guardrails.type";

export const DECLINE_POLICY_LABEL_KEYS: Record<DeclineTopicPolicy, string> = {
  quote_only: "ai-studio.guardrails.decline.policies.quote_only",
  always_handoff: "ai-studio.guardrails.decline.policies.always_handoff",
};

export const MIN_DECLINE_EXAMPLE_LENGTH = 3;

export function parseDeclineExamples(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length >= MIN_DECLINE_EXAMPLE_LENGTH)
    .slice(0, 25);
}

export function hasShortDeclineExamples(text: string): boolean {
  return text
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .some(
      (entry) => entry.length > 0 && entry.length < MIN_DECLINE_EXAMPLE_LENGTH,
    );
}

export function initialDeclineTopicDraft(
  topic: DeclineTopicItem | null,
): DeclineTopicDraft {
  return {
    slug: topic?.slug ?? "",
    label: topic?.label ?? "",
    policy: topic?.policy ?? "quote_only",
    examplesText: (topic?.examples ?? []).join("\n"),
    enabled: topic?.enabled ?? true,
  };
}

export function initialGuidanceRuleDraft(
  rule: GuidanceRuleItem | null,
): GuidanceRuleDraft {
  if (!rule) {
    return {
      name: "",
      agent: "agent",
      appliesWhen: "",
      instruction: "",
      enabled: true,
    };
  }
  return {
    name: rule.name,
    agent: rule.agent,
    appliesWhen: rule.appliesWhen ?? "",
    instruction: rule.instruction,
    enabled: rule.enabled,
  };
}

export function swapGuidanceRuleIds(
  allRules: readonly GuidanceRuleItem[],
  visibleRules: readonly GuidanceRuleItem[],
  ruleId: string,
  direction: "up" | "down" | number,
): string[] | null {
  const index = visibleRules.findIndex((rule) => rule.id === ruleId);
  const swapIndex =
    typeof direction === "number"
      ? direction
      : direction === "up"
        ? index - 1
        : index + 1;
  if (index < 0 || swapIndex < 0 || swapIndex >= visibleRules.length)
    return null;
  const targetId = visibleRules[swapIndex]?.id;
  if (!targetId || targetId === ruleId) return null;
  const ids = allRules.map((rule) => rule.id);
  const posA = ids.indexOf(ruleId);
  const posB = ids.indexOf(targetId);
  if (posA < 0 || posB < 0) return null;
  ids[posA] = targetId;
  ids[posB] = ruleId;
  return ids;
}
