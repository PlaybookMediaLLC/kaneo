import { Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge, Button, SettingsRow, Switch } from "../../ui/upstream";
import { qaChannelLabelKey } from "./qa-constants";
import type { QaScorecardItem } from "./qa-types";

export interface QaScorecardRowProps {
  scorecard: QaScorecardItem;
  canManageSettings: boolean;
  toggling: boolean;
  onEdit: (scorecard: QaScorecardItem) => void;
  onToggleEnabled: (scorecard: QaScorecardItem, enabled: boolean) => void;
  onRequestDelete: (scorecard: QaScorecardItem) => void;
}

export function QaScorecardRow({
  scorecard,
  canManageSettings,
  toggling,
  onEdit,
  onToggleEnabled,
  onRequestDelete,
}: QaScorecardRowProps) {
  const { t } = useTranslation("quills");

  return (
    <SettingsRow
      stack
      title={scorecard.name}
      description={scorecard.description ?? undefined}
      badge={
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={scorecard.autoGrade ? "info" : "outline"}>
            {scorecard.autoGrade
              ? t("qa-releases.qa.scorecards.autoGradeOn")
              : t("qa-releases.qa.scorecards.autoGradeOff")}
          </Badge>
          <Badge variant="secondary">
            {t("qa-releases.qa.scorecards.passThresholdBadge", {
              threshold: scorecard.passThreshold,
            })}
          </Badge>
          <Badge variant="outline">
            {t("qa-releases.qa.scorecards.criteriaCount", {
              count: scorecard.criteria.length,
            })}
          </Badge>
          {scorecard.channels.length === 0 ? (
            <Badge variant="outline">
              {t("qa-releases.qa.scorecards.allChannels")}
            </Badge>
          ) : (
            scorecard.channels.map((ch) => {
              const key = qaChannelLabelKey(ch);
              return (
                <Badge key={ch} variant="outline">
                  {key ? t(key) : ch}
                </Badge>
              );
            })
          )}
        </div>
      }
    >
      <Switch
        checked={scorecard.enabled}
        disabled={!canManageSettings || toggling}
        aria-label={t("qa-releases.qa.scorecards.enabledLabel", {
          name: scorecard.name,
        })}
        onCheckedChange={(checked) => onToggleEnabled(scorecard, checked)}
      />
      {canManageSettings ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onEdit(scorecard)}
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            {t("qa-releases.common.edit")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`${t("qa-releases.common.delete")} ${scorecard.name}`}
            onClick={() => onRequestDelete(scorecard)}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </Button>
        </>
      ) : null}
    </SettingsRow>
  );
}
