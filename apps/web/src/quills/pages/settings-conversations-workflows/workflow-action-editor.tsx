import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Input,
  Label,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";
import { MACRO_PRIORITY_KEYS } from "../settings-conversations-macros/macro-helpers";
import type { MacroActionOptions } from "../settings-conversations-macros/macro-action-row";
import {
  WORKFLOW_ACTION_TYPE_KEYS,
  WORKFLOW_ACTION_TYPES,
  WORKFLOW_PRIORITIES,
  type WorkflowActionType,
  type WorkflowPriority,
} from "./workflow-labels";
import { createDefaultAction, type EditableAction } from "./workflow-types";

export interface WorkflowActionEditorProps {
  compact?: boolean;
  teammatePicker?: ReactNode;
  action: EditableAction;
  options: MacroActionOptions;
  onChange: (next: EditableAction) => void;
}

function ActionSelectField({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string;
  items: readonly { value: string; label: string }[];
  onChange: (next: string) => void;
}) {
  const { t } = useTranslation("quills");
  const placeholder = t("support-ops.common.selectPlaceholder");
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Select
        items={items}
        value={value || null}
        onValueChange={(next) => {
          if (next) onChange(next);
        }}
      >
        <SelectTrigger size="sm" aria-label={label} className="max-w-56">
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
    </div>
  );
}

export function WorkflowActionEditor({
  compact,
  teammatePicker,
  action,
  options,
  onChange,
}: WorkflowActionEditorProps) {
  const { t } = useTranslation("quills");
  const snoozeId = useId();
  const typeItems = WORKFLOW_ACTION_TYPES.map((type) => ({
    value: type,
    label: t(WORKFLOW_ACTION_TYPE_KEYS[type]),
  }));

  return (
    <div
      className={
        compact ? "flex min-w-0 flex-wrap items-start gap-3" : "space-y-3"
      }
    >
      <ActionSelectField
        label={t("support-ops.workflows.actions.typeLabel")}
        value={action.type}
        items={typeItems}
        onChange={(next) =>
          onChange(createDefaultAction(next as WorkflowActionType))
        }
      />
      {action.type === "assign_agent"
        ? (teammatePicker ?? (
            <ActionSelectField
              label={t("support-ops.macros.actionFields.teammate")}
              value={action.principalId}
              items={options.teammates.map((o) => ({
                value: o.id,
                label: o.label,
              }))}
              onChange={(principalId) =>
                onChange({ type: "assign_agent", principalId })
              }
            />
          ))
        : null}
      {action.type === "assign_team" ? (
        <ActionSelectField
          label={t("support-ops.macros.actionFields.team")}
          value={action.teamId}
          items={options.teams.map((o) => ({ value: o.id, label: o.label }))}
          onChange={(teamId) => onChange({ type: "assign_team", teamId })}
        />
      ) : null}
      {action.type === "add_tag" ? (
        <ActionSelectField
          label={t("support-ops.macros.actionFields.tag")}
          value={action.tagId}
          items={options.tags.map((o) => ({ value: o.id, label: o.label }))}
          onChange={(tagId) => onChange({ type: "add_tag", tagId })}
        />
      ) : null}
      {action.type === "set_priority" ? (
        <ActionSelectField
          label={t("support-ops.macros.actionFields.priority")}
          value={action.priority}
          items={WORKFLOW_PRIORITIES.map((priority) => ({
            value: priority,
            label: t(MACRO_PRIORITY_KEYS[priority]),
          }))}
          onChange={(priority) =>
            onChange({
              type: "set_priority",
              priority: priority as WorkflowPriority,
            })
          }
        />
      ) : null}
      {action.type === "snooze" ? (
        <div className="space-y-1.5">
          <Label htmlFor={snoozeId} className="text-xs">
            {t("support-ops.workflows.actions.snoozeDurationLabel", {
              unit: t("support-ops.slas.units.minutes"),
            })}
          </Label>
          <Input
            id={snoozeId}
            size="sm"
            type="number"
            min={1}
            max={90 * 24 * 60}
            value={String(Math.max(1, Math.round(action.seconds / 60)))}
            onChange={(e) => {
              const mins = Math.max(1, Number(e.target.value) || 1);
              onChange({
                type: "snooze",
                seconds: Math.min(90 * 24 * 3600, Math.round(mins) * 60),
              });
            }}
          />
          <p className="text-xs text-muted-foreground">
            {t("support-ops.workflows.actions.snoozeHint")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
