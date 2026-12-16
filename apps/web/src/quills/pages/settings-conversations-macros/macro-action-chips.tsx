import { priorityKeys } from "../team-conversations/conversation-list";
import { useTranslation } from "react-i18next";
import { Badge } from "../../ui/upstream";
import type { MacroActionOptions } from "./macro-action-row";
import {
  MACRO_ACTION_TYPE_KEYS,
  MACRO_SNOOZE_PRESET_KEYS,
} from "./macro-helpers";
import type { MacroAction } from "./macro-types";

export function MacroActionChips({
  actions,
  options,
}: {
  actions: readonly MacroAction[];
  options?: MacroActionOptions;
}) {
  const { t } = useTranslation("quills");
  const unknown = t("team-conversations.unknown");
  const lookup = (items: MacroActionOptions["tags"] | undefined, id?: string) =>
    items?.find((item) => item.id === id)?.label ?? unknown;
  function target(action: MacroAction) {
    switch (action.type) {
      case "assign_agent":
        return lookup(options?.teammates, action.principalId);
      case "assign_team":
        return lookup(options?.teams, action.teamId);
      case "add_tag":
        return lookup(options?.tags, action.tagId);
      case "set_priority":
        return action.priority && t(priorityKeys[action.priority]);
      case "snooze":
        return action.preset && t(MACRO_SNOOZE_PRESET_KEYS[action.preset]);
      case "set_attribute": {
        const value = action.values?.join(", ") ?? action.value;
        return t("support-ops.macros.attributePreview", {
          key: action.key,
          value: value ?? t("support-ops.macros.attributeModes.null"),
        });
      }
      case "close":
        return null;
    }
  }
  // Multiple actions may target the same field. Preserve their order and multiplicity.
  const occurrences = new Map<string, number>();
  return (
    <span className="flex min-w-0 flex-wrap gap-1">
      {actions.map((action) => {
        const label = target(action);
        const key = action.type + "-" + label;
        const occurrence = (occurrences.get(key) ?? 0) + 1;
        occurrences.set(key, occurrence);
        return (
          <Badge
            key={key + "-" + occurrence}
            variant="outline"
            size="sm"
            className="max-w-full text-xs"
          >
            <span>{t(MACRO_ACTION_TYPE_KEYS[action.type])}</span>
            <span className="truncate empty:hidden">{label}</span>
          </Badge>
        );
      })}
    </span>
  );
}
