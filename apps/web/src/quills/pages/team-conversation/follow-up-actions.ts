import type {
  MacroAction,
  MacroActionInput,
} from "../settings-conversations-macros/macro-types";

export function followUpInput(action: MacroAction): MacroActionInput {
  switch (action.type) {
    case "assign_agent":
      return { type: action.type, principalId: action.principalId! };
    case "assign_team":
      return { type: action.type, teamId: action.teamId! };
    case "add_tag":
      return { type: action.type, tagId: action.tagId! };
    case "set_priority":
      return { type: action.type, priority: action.priority! };
    case "snooze":
      return { type: action.type, preset: action.preset! };
    case "close":
      return { type: action.type };
    case "set_attribute":
      return {
        type: action.type,
        key: action.key!,
        value: action.values ?? action.value ?? null,
      };
  }
}

export function followUpView(action: MacroActionInput): MacroAction {
  if (action.type !== "set_attribute") return action;
  return Array.isArray(action.value)
    ? { type: action.type, key: action.key, values: action.value }
    : { type: action.type, key: action.key, value: action.value };
}
