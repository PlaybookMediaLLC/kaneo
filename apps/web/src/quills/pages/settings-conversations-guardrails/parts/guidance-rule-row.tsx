import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GuidanceRuleItem } from "../../../api/team/guidance-rules";
import {
  Badge,
  Button,
  RowActionsMenu,
  SettingsRow,
  Switch,
} from "../../../ui/upstream";

export interface GuidanceRuleRowProps {
  rule: GuidanceRuleItem;
  appliedCount: number;
  canManage: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  reordering: boolean;
  onMove: (ruleId: string, direction: "up" | "down") => void;
  onToggle: (rule: GuidanceRuleItem, enabled: boolean) => Promise<void>;
  onEdit: (rule: GuidanceRuleItem) => void;
  onDelete: (rule: GuidanceRuleItem) => void;
}

export function GuidanceRuleRow({
  rule,
  appliedCount,
  canManage,
  canMoveUp,
  canMoveDown,
  reordering,
  onMove,
  onToggle,
  onEdit,
  onDelete,
}: GuidanceRuleRowProps) {
  const { t } = useTranslation("quills");
  const [toggling, setToggling] = useState(false);

  const handleToggle = async (next: boolean) => {
    setToggling(true);
    try {
      await onToggle(rule, next);
    } finally {
      setToggling(false);
    }
  };

  return (
    <SettingsRow
      title={rule.name}
      description={
        <div className="space-y-0.5">
          <p className="text-xs text-muted-foreground">
            {rule.appliesWhen
              ? rule.appliesWhen
              : t("ai-studio.guardrails.guidance.alwaysApplies")}
          </p>
          <p className="line-clamp-2 text-xs text-foreground/80">
            {rule.instruction}
          </p>
        </div>
      }
      badge={
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">
            {rule.agent === "agent"
              ? t("ai-studio.common.agent")
              : t("ai-studio.common.copilot")}
          </Badge>
          <Badge variant="outline">
            {t("ai-studio.guardrails.guidance.applied90d", {
              count: appliedCount,
            })}
          </Badge>
        </div>
      }
    >
      {canManage ? (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={t("ai-studio.guardrails.guidance.moveUp")}
            disabled={!canMoveUp || reordering}
            onClick={() => onMove(rule.id, "up")}
          >
            <ArrowUp className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={t("ai-studio.guardrails.guidance.moveDown")}
            disabled={!canMoveDown || reordering}
            onClick={() => onMove(rule.id, "down")}
          >
            <ArrowDown className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
      <Switch
        aria-label={rule.name}
        checked={rule.enabled}
        disabled={!canManage || toggling}
        onCheckedChange={(next) => void handleToggle(next)}
      />
      {canManage ? (
        <RowActionsMenu
          label={t("ai-studio.common.actions")}
          actions={[
            {
              id: "edit",
              label: t("ai-studio.common.edit"),
              icon: Pencil,
              onSelect: () => onEdit(rule),
            },
            {
              id: "delete",
              label: t("ai-studio.common.delete"),
              icon: Trash2,
              destructive: true,
              onSelect: () => onDelete(rule),
            },
          ]}
        />
      ) : null}
    </SettingsRow>
  );
}
