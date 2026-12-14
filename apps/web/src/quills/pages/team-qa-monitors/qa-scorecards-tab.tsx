import { Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { QaScorecardItem } from "../../api/team/qa-monitors";
import type { PortalProblem } from "../../core/types";
import { TeamStateView } from "../../team/team-state-view";
import {
  Badge,
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsEmpty,
  SettingsRow,
  Switch,
} from "../../ui/upstream";

export interface QaScorecardsTabProps {
  scorecards: QaScorecardItem[];
  loading: boolean;
  problem: PortalProblem | null;
  canManageSettings: boolean;
  togglingId: string | null;
  deletingId: string | null;
  onRetry: () => void;
  onCreate: () => void;
  onEdit: (scorecard: QaScorecardItem) => void;
  onToggleEnabled: (scorecard: QaScorecardItem, enabled: boolean) => void;
  onDelete: (scorecardId: string) => Promise<void>;
}

function ScorecardBadges({ scorecard }: { scorecard: QaScorecardItem }) {
  const { t } = useTranslation("quills");
  return (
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
        scorecard.channels.map((ch) => (
          <Badge key={ch} variant="outline">
            {t(`qa-releases.channels.${ch}`, { defaultValue: ch })}
          </Badge>
        ))
      )}
    </div>
  );
}

export function QaScorecardsTab({
  scorecards,
  loading,
  problem,
  canManageSettings,
  togglingId,
  deletingId,
  onRetry,
  onCreate,
  onEdit,
  onToggleEnabled,
  onDelete,
}: QaScorecardsTabProps) {
  const { t } = useTranslation("quills");
  const [deleteTarget, setDeleteTarget] = useState<QaScorecardItem | null>(
    null,
  );

  return (
    <div className="space-y-4">
      {canManageSettings ? (
        <div className="flex justify-end">
          <Button type="button" size="sm" onClick={onCreate}>
            <Plus className="size-3.5" aria-hidden="true" />
            {t("qa-releases.qa.scorecards.createButton")}
          </Button>
        </div>
      ) : null}

      <TeamStateView loading={loading} problem={problem} onRetry={onRetry}>
        <SettingsCard>
          {scorecards.length === 0 ? (
            <SettingsEmpty
              icon={<ShieldCheck aria-hidden="true" />}
              title={t("qa-releases.qa.scorecards.emptyTitle")}
              description={t("qa-releases.qa.scorecards.emptyDescription")}
            />
          ) : (
            scorecards.map((scorecard) => (
              <SettingsRow
                key={scorecard.id}
                stack
                title={scorecard.name}
                description={scorecard.description ?? undefined}
                badge={<ScorecardBadges scorecard={scorecard} />}
              >
                <Switch
                  checked={scorecard.enabled}
                  disabled={!canManageSettings || togglingId === scorecard.id}
                  aria-label={t("qa-releases.qa.scorecards.enabledLabel", {
                    name: scorecard.name,
                  })}
                  onCheckedChange={(checked) =>
                    onToggleEnabled(scorecard, checked)
                  }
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
                      onClick={() => setDeleteTarget(scorecard)}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </Button>
                  </>
                ) : null}
              </SettingsRow>
            ))
          )}
        </SettingsCard>
      </TeamStateView>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={t("qa-releases.qa.scorecards.deleteTitle")}
        description={
          deleteTarget
            ? t("qa-releases.qa.scorecards.deleteDescription", {
                name: deleteTarget.name,
              })
            : undefined
        }
        confirmLabel={t("qa-releases.qa.scorecards.deleteConfirm")}
        pendingLabel={t("qa-releases.common.deleting")}
        pending={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onConfirm={() => {
          if (!deleteTarget) return;
          void onDelete(deleteTarget.id).then(() => setDeleteTarget(null));
        }}
      />
    </div>
  );
}
