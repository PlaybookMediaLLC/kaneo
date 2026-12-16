import type { PortalProblem } from "../../core/types";
import type { TeamPermissions } from "../../team/runtime";
import type { Priority } from "../team-conversations/conversation-list";
import type { MacroAction, MacroActionInput, MacroScope } from "./macro-types";

export function canManageMacros(
  permissions: TeamPermissions,
  error: PortalProblem | null,
) {
  // Keep edits mounted through a transient refetch failure, but never after losing access.
  return (
    permissions.read &&
    permissions.manageSettings &&
    error?.kind !== "noAccess" &&
    error?.kind !== "authRequired"
  );
}

export const MACRO_VARIABLES = [
  "firstName",
  "lastName",
  "email",
  "conversationTitle",
] as const;

export const MACRO_SCOPES: readonly MacroScope[] = [
  "support",
  "feedback",
  "both",
];

export const MACRO_SCOPE_KEYS: Record<MacroScope, string> = {
  support: "support-ops.macros.scopes.support",
  feedback: "support-ops.macros.scopes.feedback",
  both: "support-ops.macros.scopes.both",
};

export const MACRO_SNOOZE_PRESETS = [
  "until_reply",
  "tomorrow",
  "next_week",
] as const;

export type MacroSnoozePreset = (typeof MACRO_SNOOZE_PRESETS)[number];

export const MACRO_SNOOZE_PRESET_KEYS: Record<MacroSnoozePreset, string> = {
  until_reply: "support-ops.macros.snoozePresets.until_reply",
  tomorrow: "support-ops.macros.snoozePresets.tomorrow",
  next_week: "support-ops.macros.snoozePresets.next_week",
};

export const MACRO_ACTION_TYPES = [
  "assign_agent",
  "assign_team",
  "add_tag",
  "set_priority",
  "snooze",
  "close",
  "set_attribute",
] as const;

export type MacroActionType = (typeof MACRO_ACTION_TYPES)[number];

export const MACRO_ACTION_TYPE_KEYS: Record<MacroActionType, string> = {
  assign_agent: "support-ops.macros.actionTypes.assign_agent",
  assign_team: "support-ops.macros.actionTypes.assign_team",
  add_tag: "support-ops.macros.actionTypes.add_tag",
  set_priority: "support-ops.macros.actionTypes.set_priority",
  snooze: "support-ops.macros.actionTypes.snooze",
  close: "support-ops.macros.actionTypes.close",
  set_attribute: "support-ops.macros.actionTypes.set_attribute",
};

export type AttributeValueMode =
  | "string"
  | "number"
  | "boolean"
  | "list"
  | "null";

export const ATTRIBUTE_MODE_KEYS: Record<AttributeValueMode, string> = {
  string: "support-ops.macros.attributeModes.string",
  number: "support-ops.macros.attributeModes.number",
  boolean: "support-ops.macros.attributeModes.boolean",
  list: "support-ops.macros.attributeModes.list",
  null: "support-ops.macros.attributeModes.null",
};

export type MacroActionDraft =
  | { id: string; type: "assign_agent"; principalId: string }
  | { id: string; type: "assign_team"; teamId: string }
  | { id: string; type: "add_tag"; tagId: string }
  | { id: string; type: "set_priority"; priority: Priority }
  | { id: string; type: "snooze"; preset: MacroSnoozePreset }
  | { id: string; type: "close" }
  | {
      id: string;
      type: "set_attribute";
      key: string;
      mode: AttributeValueMode;
      rawValue: string;
    };

let nextDraftCounter = 0;

function makeDraftId(): string {
  nextDraftCounter += 1;
  return `macro-action-${nextDraftCounter}`;
}

export function createDraftAction(type: MacroActionType): MacroActionDraft {
  const id = makeDraftId();
  if (type === "assign_agent") return { id, type, principalId: "" };
  if (type === "assign_team") return { id, type, teamId: "" };
  if (type === "add_tag") return { id, type, tagId: "" };
  if (type === "set_priority") return { id, type, priority: "medium" };
  if (type === "snooze") return { id, type, preset: "tomorrow" };
  if (type === "close") return { id, type };
  return { id, type: "set_attribute", key: "", mode: "string", rawValue: "" };
}

function toAttributeDraft(id: string, action: MacroAction): MacroActionDraft {
  const key = action.key ?? "";
  if (action.values) {
    return {
      id,
      type: "set_attribute",
      key,
      mode: "list",
      rawValue: action.values.join(", "),
    };
  }
  if (action.value === null || action.value === undefined) {
    return { id, type: "set_attribute", key, mode: "null", rawValue: "" };
  }
  if (typeof action.value === "boolean") {
    return {
      id,
      type: "set_attribute",
      key,
      mode: "boolean",
      rawValue: action.value ? "true" : "false",
    };
  }
  if (typeof action.value === "number") {
    return {
      id,
      type: "set_attribute",
      key,
      mode: "number",
      rawValue: String(action.value),
    };
  }
  return {
    id,
    type: "set_attribute",
    key,
    mode: "string",
    rawValue: action.value,
  };
}

export function toMacroActionDraft(action: MacroAction): MacroActionDraft {
  const id = makeDraftId();
  if (action.type === "assign_agent") {
    return { id, type: "assign_agent", principalId: action.principalId ?? "" };
  }
  if (action.type === "assign_team") {
    return { id, type: "assign_team", teamId: action.teamId ?? "" };
  }
  if (action.type === "add_tag") {
    return { id, type: "add_tag", tagId: action.tagId ?? "" };
  }
  if (action.type === "set_priority") {
    return { id, type: "set_priority", priority: action.priority ?? "medium" };
  }
  if (action.type === "snooze") {
    return { id, type: "snooze", preset: action.preset ?? "tomorrow" };
  }
  if (action.type === "close") return { id, type: "close" };
  return toAttributeDraft(id, action);
}

function parseAttributeValue(
  mode: AttributeValueMode,
  rawValue: string,
): string | number | boolean | string[] | null | undefined {
  if (mode === "null") return null;
  if (mode === "boolean") return rawValue === "true";
  if (mode === "number") {
    const parsed = Number(rawValue);
    return Number.isFinite(parsed) && rawValue.trim() !== ""
      ? parsed
      : undefined;
  }
  if (mode === "list") {
    return rawValue
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return rawValue;
}

export function toMacroActionInput(
  draft: MacroActionDraft,
): MacroActionInput | null {
  if (draft.type === "assign_agent") {
    return draft.principalId
      ? { type: "assign_agent", principalId: draft.principalId }
      : null;
  }
  if (draft.type === "assign_team") {
    return draft.teamId ? { type: "assign_team", teamId: draft.teamId } : null;
  }
  if (draft.type === "add_tag") {
    return draft.tagId ? { type: "add_tag", tagId: draft.tagId } : null;
  }
  if (draft.type === "set_priority") {
    return { type: "set_priority", priority: draft.priority };
  }
  if (draft.type === "snooze") {
    return { type: "snooze", preset: draft.preset };
  }
  if (draft.type === "close") return { type: "close" };
  const key = draft.key.trim();
  if (!key) return null;
  const value = parseAttributeValue(draft.mode, draft.rawValue);
  if (value === undefined) return null;
  return { type: "set_attribute", key, value };
}

export function insertVariableText(
  body: string,
  variable: string,
  start: number,
  end: number,
): { nextBody: string; nextCursor: number } {
  const token = `{${variable}}`;
  const nextBody = `${body.slice(0, start)}${token}${body.slice(end)}`;
  return { nextBody, nextCursor: start + token.length };
}

/** Replaces empty `{email}` interpolation with a readable fallback so "sent to ." never occurs. */
export function resolveEmptyEmailVariable(
  template: string,
  rendered: string,
  fallback: string,
  visitorEmail?: string | null,
): string {
  if (!template.includes("{email}")) return rendered;
  const email = visitorEmail?.trim();
  if (email) return rendered.replaceAll("{email}", email);
  if (rendered.includes("{email}")) {
    return rendered.replaceAll("{email}", fallback);
  }
  let output = rendered;
  const parts = template.split("{email}");
  for (let idx = 0; idx < parts.length - 1; idx += 1) {
    const before = parts[idx]?.split(/\{[a-zA-Z]+\}/).pop() ?? "";
    const after = parts[idx + 1]?.split(/\{[a-zA-Z]+\}/)[0] ?? "";
    const gap = `${before}${after}`;
    if (!gap && !output.trim()) return fallback;
    if (gap && output.includes(gap)) {
      output = output.replace(gap, `${before}${fallback}${after}`);
    }
  }
  return output;
}
