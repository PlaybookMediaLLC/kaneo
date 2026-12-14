import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Button,
  Input,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";
import {
  ATTRIBUTE_MODE_KEYS,
  createDraftAction,
  MACRO_ACTION_TYPE_KEYS,
  MACRO_ACTION_TYPES,
  MACRO_PRIORITIES,
  MACRO_PRIORITY_KEYS,
  MACRO_SNOOZE_PRESET_KEYS,
  MACRO_SNOOZE_PRESETS,
  type AttributeValueMode,
  type MacroActionDraft,
  type MacroActionType,
  type MacroPriority,
  type MacroSnoozePreset,
} from "./macro-helpers";

export interface NamedOption {
  id: string;
  label: string;
}

export interface MacroActionOptions {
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

function SimpleSelect({
  ariaLabel,
  value,
  placeholder,
  items,
  onChange,
}: {
  ariaLabel: string;
  value: string;
  placeholder: string;
  items: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select
      items={items}
      value={value || null}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={ariaLabel}
        className="min-w-36 flex-1"
      >
        <SelectValue placeholder={placeholder}>
          {(current: string | null) =>
            items.find((item) => item.value === current)?.label ?? placeholder
          }
        </SelectValue>
      </SelectTrigger>
      <PortalSelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </PortalSelectContent>
    </Select>
  );
}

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
      <SimpleSelect
        ariaLabel={t("support-ops.macros.actionFields.attributeMode")}
        value={action.mode}
        placeholder={t("support-ops.common.selectPlaceholder")}
        items={modeItems}
        onChange={(mode) =>
          onChange({
            ...action,
            mode: mode as AttributeValueMode,
            rawValue: mode === "boolean" ? "true" : "",
          })
        }
      />
      {action.mode === "boolean" ? (
        <SimpleSelect
          ariaLabel={t("support-ops.macros.actionFields.attributeValue")}
          value={action.rawValue || "true"}
          placeholder={t("support-ops.common.selectPlaceholder")}
          items={boolItems}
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
      <SimpleSelect
        ariaLabel={t("support-ops.macros.actionFields.teammate")}
        value={action.principalId}
        placeholder={placeholder}
        items={options.teammates.map((o) => ({ value: o.id, label: o.label }))}
        onChange={(principalId) => onChange({ ...action, principalId })}
      />
    );
  }
  if (action.type === "assign_team") {
    return (
      <SimpleSelect
        ariaLabel={t("support-ops.macros.actionFields.team")}
        value={action.teamId}
        placeholder={placeholder}
        items={options.teams.map((o) => ({ value: o.id, label: o.label }))}
        onChange={(teamId) => onChange({ ...action, teamId })}
      />
    );
  }
  if (action.type === "add_tag") {
    return (
      <SimpleSelect
        ariaLabel={t("support-ops.macros.actionFields.tag")}
        value={action.tagId}
        placeholder={placeholder}
        items={options.tags.map((o) => ({ value: o.id, label: o.label }))}
        onChange={(tagId) => onChange({ ...action, tagId })}
      />
    );
  }
  if (action.type === "set_priority") {
    return (
      <SimpleSelect
        ariaLabel={t("support-ops.macros.actionFields.priority")}
        value={action.priority}
        placeholder={placeholder}
        items={MACRO_PRIORITIES.map((priority) => ({
          value: priority,
          label: t(MACRO_PRIORITY_KEYS[priority]),
        }))}
        onChange={(priority) =>
          onChange({ ...action, priority: priority as MacroPriority })
        }
      />
    );
  }
  if (action.type === "snooze") {
    return (
      <SimpleSelect
        ariaLabel={t("support-ops.macros.actionFields.snoozePreset")}
        value={action.preset}
        placeholder={placeholder}
        items={MACRO_SNOOZE_PRESETS.map((preset) => ({
          value: preset,
          label: t(MACRO_SNOOZE_PRESET_KEYS[preset]),
        }))}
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
  const typeItems = MACRO_ACTION_TYPES.map((type) => ({
    value: type,
    label: t(MACRO_ACTION_TYPE_KEYS[type]),
  }));
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-2.5">
      <SimpleSelect
        ariaLabel={t("support-ops.macros.actionsTitle")}
        value={action.type}
        placeholder={t("support-ops.common.selectPlaceholder")}
        items={typeItems}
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
