import type {
  AutomationWorkflow,
  WorkflowPreviewResult,
} from "../settings-conversations-workflows/workflow-api-types";
import {
  CONDITION_OP_KEYS,
  WORKFLOW_ACTION_TYPE_KEYS,
  WORKFLOW_ACTION_TYPES,
  WORKFLOW_TRIGGER_KEYS,
  WORKFLOW_TRIGGERS,
} from "../settings-conversations-workflows/workflow-labels";
import {
  priorityKeys,
  priorities,
} from "../team-conversations/conversation-list";
import type { Condition, Comparison, Block } from "./graph-builder";
import { fields, fieldOptions, type RuleOptions } from "./rule-options";

export type Translate = (
  key: string,
  params?: Record<string, string | number>,
) => string;
type Action = WorkflowPreviewResult["actions"][number];

export function triggerLabel(type: string, t: Translate) {
  const trigger = WORKFLOW_TRIGGERS.find((value) => value === type);
  return trigger ? t(WORKFLOW_TRIGGER_KEYS[trigger]) : type;
}

export function actionName(type: string, t: Translate) {
  const action = WORKFLOW_ACTION_TYPES.find((value) => value === type);
  return action ? t(WORKFLOW_ACTION_TYPE_KEYS[action]) : type;
}

export function actionLabel(
  action: Action,
  options: RuleOptions,
  t: Translate,
) {
  const name = actionName(action.type, t);
  const priority = priorities.find((value) => value === action.priority);
  switch (action.type) {
    case "snooze":
      return t("automation.snooze", { seconds: action.seconds ?? 0 });
    case "assign_agent":
      return t("automation.assignAgent", {
        name:
          options.teammates.find((p) => p.id === action.principalId)?.label ??
          t("automation.teammate"),
      });
    case "assign_team":
      return t("automation.assignTeam", {
        name:
          options.teams.find((p) => p.id === action.teamId)?.label ??
          t("automation.unavailable"),
      });
    case "add_tag":
      return t("automation.addTag", {
        name:
          options.tags.find((p) => p.id === action.tagId)?.label ??
          t("automation.unavailable"),
      });
    case "set_priority":
      return priority
        ? t("automation.priority", { name: t(priorityKeys[priority]) })
        : name;
    default:
      return name;
  }
}

function comparisonLabel(rule: Comparison, options: RuleOptions, t: Translate) {
  const field =
    fields(options.attributes, t, true).find((f) => f.value === rule.field)
      ?.label ?? rule.field;
  const { choices } = fieldOptions(rule.field, options, t);
  const values =
    rule.values ?? (rule.value == null ? [] : [String(rule.value)]);
  const value = values
    .map((id) =>
      choices
        ? (choices.find((c) => c.id === id)?.label ??
          t("automation.unavailable"))
        : t("automation.quoted", { value: id }),
    )
    .join(", ");
  return [field, t(CONDITION_OP_KEYS[rule.op]), value]
    .filter(Boolean)
    .join(" ");
}

export function conditionLabel(
  condition: Condition,
  options: RuleOptions,
  t: Translate,
): string {
  if ("field" in condition) return comparisonLabel(condition, options, t);
  const groups = ["all", "any"] as const;
  return (
    groups
      .map((mode) => {
        const terms =
          condition[mode]?.map((row) => conditionLabel(row, options, t)) ?? [];
        const text = terms.join(
          mode === "all" ? t("automation.and") : t("automation.or"),
        );
        return terms.length > 1 ? "(" + text + ")" : text;
      })
      .filter(Boolean)
      .join(t("automation.and")) || t("automation.always")
  );
}

export function ruleSummary(
  trigger: AutomationWorkflow["triggerType"],
  blocks: Block[] | undefined,
  options: RuleOptions,
  t: Translate,
) {
  const parts = [triggerLabel(trigger, t)];
  if (!blocks) return parts[0];
  for (const step of blocks) {
    if (step.type === "condition")
      parts.push(
        t("automation.when", {
          condition: conditionLabel(step.condition, options, t),
        }),
      );
    if (step.type === "action")
      parts.push(actionLabel(step.action, options, t));
    if (step.type === "branch")
      parts.push(t("automation.paths", { count: step.paths.length }));
  }
  return parts.join(" → ");
}
