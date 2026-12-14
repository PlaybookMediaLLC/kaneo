import { Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { TeamStateView } from "../../team/team-state-view";
import {
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsEmpty,
} from "../../ui/upstream";
import { QaScorecardRow } from "./qa-scorecard-row";
import type { QaScorecardItem } from "./qa-types";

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
            <div role="status">
              <SettingsEmpty
                icon={<ShieldCheck aria-hidden="true" />}
                title={t("qa-releases.qa.scorecards.emptyTitle")}
                description={t("qa-releases.qa.scorecards.emptyDescription")}
              />
            </div>
          ) : (
            scorecards.map((scorecard) => (
              <QaScorecardRow
                key={scorecard.id}
                scorecard={scorecard}
                canManageSettings={canManageSettings}
                toggling={togglingId === scorecard.id}
                onEdit={onEdit}
                onToggleEnabled={onToggleEnabled}
                onRequestDelete={setDeleteTarget}
              />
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
