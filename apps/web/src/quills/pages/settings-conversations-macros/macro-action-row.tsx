import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PropertySelect } from "../../ui/inbox/property-select";
import { Button, Input } from "../../ui/upstream";
import { AssigneePicker } from "../team-conversation/assignee-picker";
import {
  priorities,
  priorityKeys,
  type Priority,
} from "../team-conversations/conversation-list";
import {
  ATTRIBUTE_MODE_KEYS,
  createDraftAction,
  MACRO_ACTION_TYPE_KEYS,
  MACRO_ACTION_TYPES,
  MACRO_SNOOZE_PRESET_KEYS,
  MACRO_SNOOZE_PRESETS,
  type AttributeValueMode,
  type MacroActionDraft,
  type MacroActionType,
  type MacroSnoozePreset,
} from "./macro-helpers";

export interface NamedOption {
  id: string;
  label: string;
}

export interface MacroActionOptions {
  catalog?: Pick<
    import("../../api/team/get-reply-follow-ups").GetReplyFollowUpsResponse,
    "actionTypes" | "priorities" | "snoozePresets" | "maxActions"
  >;
  teammates: readonly NamedOption[];
  teams: readonly NamedOption[];
  tags: readonly NamedOption[];
}

export interface MacroActionRowProps {
  action: MacroActionDraft;
  options: MacroActionOptions;
  onChange: (next: MacroActionDraft) => void;
  onRemove: () => void;
}

const ATTRIBUTE_MODES: readonly AttributeValueMode[] = [
  "string",
  "number",
  "boolean",
  "list",
  "null",
];

function AttributeActionFields({
  action,
  onChange,
}: {
  action: Extract<MacroActionDraft, { type: "set_attribute" }>;
  onChange: (next: MacroActionDraft) => void;
}) {
  const { t } = useTranslation("quills");
  const modeItems = ATTRIBUTE_MODES.map((mode) => ({
    value: mode,
    label: t(ATTRIBUTE_MODE_KEYS[mode]),
  }));
  const boolItems = [
    { value: "true", label: t("support-ops.macros.booleans.true") },
    { value: "false", label: t("support-ops.macros.booleans.false") },
  ];
  return (
    <div className="flex flex-1 flex-wrap items-center gap-2">
      <Input
        size="sm"
        aria-label={t("support-ops.macros.actionFields.attributeKey")}
        placeholder={t(
          "support-ops.macros.actionFields.attributeKeyPlaceholder",
        )}
        value={action.key}
        onChange={(e) => onChange({ ...action, key: e.target.value })}
        className="w-36"
      />
      <PropertySelect
        label={t("support-ops.macros.actionFields.attributeMode")}
        value={action.mode}
        placeholder={t("support-ops.common.selectPlaceholder")}
        options={modeItems}
        onChange={(mode) =>
          onChange({
            ...action,
            mode: mode as AttributeValueMode,
            rawValue: mode === "boolean" ? "true" : "",
          })
        }
      />
      {action.mode === "boolean" ? (
        <PropertySelect
          label={t("support-ops.macros.actionFields.attributeValue")}
          value={action.rawValue || "true"}
          placeholder={t("support-ops.common.selectPlaceholder")}
          options={boolItems}
          onChange={(rawValue) => onChange({ ...action, rawValue })}
        />
      ) : null}
      {action.mode !== "null" && action.mode !== "boolean" ? (
        <Input
          size="sm"
          type={action.mode === "number" ? "number" : "text"}
          aria-label={t("support-ops.macros.actionFields.attributeValue")}
          placeholder={
            action.mode === "list"
              ? t("support-ops.macros.actionFields.attributeListPlaceholder")
              : t("support-ops.macros.actionFields.attributeValuePlaceholder")
          }
          value={action.rawValue}
          onChange={(e) => onChange({ ...action, rawValue: e.target.value })}
          className="min-w-32 flex-1"
        />
      ) : null}
    </div>
  );
}

function ActionValueControl({
  action,
  options,
  onChange,
}: Omit<MacroActionRowProps, "onRemove">) {
  const { t } = useTranslation("quills");
  const placeholder = t("support-ops.common.selectPlaceholder");
  if (action.type === "assign_agent") {
    return (
      <AssigneePicker
        value={action.principalId || null}
        myPrincipalId={null}
        people={options.teammates.map(({ id, label }) => ({ id, name: label }))}
        onChange={(principalId) =>
          onChange({ ...action, principalId: principalId ?? "" })
        }
      />
    );
  }
  if (action.type === "assign_team") {
    return (
      <PropertySelect
        label={t("support-ops.macros.actionFields.team")}
        value={action.teamId}
        placeholder={placeholder}
        options={options.teams.map((o) => ({ value: o.id, label: o.label }))}
        onChange={(teamId) => onChange({ ...action, teamId })}
      />
    );
  }
  if (action.type === "add_tag") {
    return (
      <PropertySelect
        label={t("support-ops.macros.actionFields.tag")}
        value={action.tagId}
        placeholder={placeholder}
        options={options.tags.map((o) => ({ value: o.id, label: o.label }))}
        onChange={(tagId) => onChange({ ...action, tagId })}
      />
    );
  }
  if (action.type === "set_priority") {
    return (
      <PropertySelect
        label={t("support-ops.macros.actionFields.priority")}
        value={action.priority}
        placeholder={placeholder}
        options={(options.catalog?.priorities ?? priorities).map(
          (priority) => ({
            value: priority,
            label: t(priorityKeys[priority]),
          }),
        )}
        onChange={(priority) =>
          onChange({ ...action, priority: priority as Priority })
        }
      />
    );
  }
  if (action.type === "snooze") {
    return (
      <PropertySelect
        label={t("support-ops.macros.actionFields.snoozePreset")}
        value={action.preset}
        placeholder={placeholder}
        options={(options.catalog?.snoozePresets ?? MACRO_SNOOZE_PRESETS).map(
          (preset) => ({
            value: preset,
            label: t(MACRO_SNOOZE_PRESET_KEYS[preset]),
          }),
        )}
        onChange={(preset) =>
          onChange({ ...action, preset: preset as MacroSnoozePreset })
        }
      />
    );
  }
  if (action.type === "set_attribute") {
    return <AttributeActionFields action={action} onChange={onChange} />;
  }
  return null;
}

export function MacroActionRow({
  action,
  options,
  onChange,
  onRemove,
}: MacroActionRowProps) {
  const { t } = useTranslation("quills");
  const typeItems = (options.catalog?.actionTypes ?? MACRO_ACTION_TYPES).map(
    (type) => ({
      value: type,
      label: t(MACRO_ACTION_TYPE_KEYS[type]),
    }),
  );
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-2.5">
      <PropertySelect
        label={t("support-ops.macros.actionsTitle")}
        value={action.type}
        placeholder={t("support-ops.common.selectPlaceholder")}
        options={typeItems}
        onChange={(nextType) => {
          const fresh = createDraftAction(nextType as MacroActionType);
          onChange({ ...fresh, id: action.id });
        }}
      />
      <ActionValueControl
        action={action}
        options={options}
        onChange={onChange}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("support-ops.common.remove")}
        onClick={onRemove}
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}
