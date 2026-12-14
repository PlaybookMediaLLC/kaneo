import { Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  RowActionsMenu,
  SettingsRow,
  StatusBadge,
  Switch,
} from "../../../ui/upstream";
import { DECLINE_POLICY_LABEL_KEYS } from "../guardrails-helpers";
import type { DeclineTopicItem } from "../guardrails.type";

export interface DeclineTopicRowProps {
  topic: DeclineTopicItem;
  canManage: boolean;
  updating: boolean;
  onToggle: (topic: DeclineTopicItem, enabled: boolean) => void;
  onEdit: (topic: DeclineTopicItem) => void;
  onDelete: (topic: DeclineTopicItem) => void;
}

export function DeclineTopicRow({
  topic,
  canManage,
  updating,
  onToggle,
  onEdit,
  onDelete,
}: DeclineTopicRowProps) {
  const { t } = useTranslation("quills");
  return (
    <SettingsRow
      title={topic.label}
      description={
        topic.examples.length > 0
          ? `${topic.slug} · ${topic.examples.join(", ")}`
          : topic.slug
      }
      badge={
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge
            tone={topic.policy === "always_handoff" ? "warning" : "neutral"}
          >
            {t(DECLINE_POLICY_LABEL_KEYS[topic.policy])}
          </StatusBadge>
          {topic.isDefault ? (
            <Badge variant="outline">
              {t("ai-studio.guardrails.decline.defaultBadge")}
            </Badge>
          ) : null}
        </div>
      }
    >
      <Switch
        aria-label={topic.label}
        checked={topic.enabled}
        disabled={!canManage || updating}
        onCheckedChange={(enabled) => onToggle(topic, enabled)}
      />
      {canManage ? (
        <RowActionsMenu
          label={t("ai-studio.common.actions")}
          actions={[
            {
              id: "edit",
              label: t("ai-studio.common.edit"),
              icon: Pencil,
              onSelect: () => onEdit(topic),
            },
            {
              id: "delete",
              label: t("ai-studio.common.delete"),
              icon: Trash2,
              destructive: true,
              onSelect: () => onDelete(topic),
            },
          ]}
        />
      ) : null}
    </SettingsRow>
  );
}
