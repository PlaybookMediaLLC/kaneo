import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { SkillItem } from "../../../api/team/skills";
import {
  Badge,
  RowActionsMenu,
  SettingsRow,
  Switch,
} from "../../../ui/upstream";

export interface SkillRowProps {
  skill: SkillItem;
  canManage: boolean;
  onToggle: (skill: SkillItem, enabled: boolean) => Promise<void>;
  onEdit: (skill: SkillItem) => void;
  onDelete: (skill: SkillItem) => void;
}

export function SkillRow({
  skill,
  canManage,
  onToggle,
  onEdit,
  onDelete,
}: SkillRowProps) {
  const { t } = useTranslation("quills");
  const [toggling, setToggling] = useState(false);

  const handleToggle = async (next: boolean) => {
    setToggling(true);
    try {
      await onToggle(skill, next);
    } finally {
      setToggling(false);
    }
  };

  const toolBadge =
    skill.allowedTools.length === 0
      ? t("ai-studio.skills.unrestrictedTools")
      : t("ai-studio.skills.toolCount", { count: skill.allowedTools.length });

  return (
    <SettingsRow
      title={skill.name}
      description={skill.whenToUse}
      badge={
        <div className="flex flex-wrap items-center gap-1.5">
          {skill.assignments.agent ? (
            <Badge variant="secondary">{t("ai-studio.common.agent")}</Badge>
          ) : null}
          {skill.assignments.copilot ? (
            <Badge variant="secondary">{t("ai-studio.common.copilot")}</Badge>
          ) : null}
          <Badge variant="outline">{toolBadge}</Badge>
        </div>
      }
    >
      <Switch
        aria-label={skill.name}
        checked={skill.enabled}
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
              onSelect: () => onEdit(skill),
            },
            {
              id: "delete",
              label: t("ai-studio.common.delete"),
              icon: Trash2,
              destructive: true,
              onSelect: () => onDelete(skill),
            },
          ]}
        />
      ) : null}
    </SettingsRow>
  );
}
