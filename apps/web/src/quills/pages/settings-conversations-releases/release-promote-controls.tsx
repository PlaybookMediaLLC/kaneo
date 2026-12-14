import { FlaskConical, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, ConfirmDialog, TooltipProvider } from "../../ui/upstream";
import {
  canRollbackRelease,
  type ReleaseEvalGateState,
} from "./release-helpers";
import { ReleasePromoteButtons } from "./release-promote-buttons";
import type { AssistantReleaseSummary } from "./release-types";

export interface ReleasePromoteControlsProps {
  release: AssistantReleaseSummary;
  allReleases: AssistantReleaseSummary[];
  evalState: ReleaseEvalGateState;
  canManage: boolean;
  runningEval: boolean;
  promoting: boolean;
  rollingBack: boolean;
  onRunEval: (releaseId: string) => void;
  onPromote: (
    releaseId: string,
    targetStatus: "canary" | "live",
    rolloutPercent: 10 | 50 | 100,
  ) => void;
  onRollback: (releaseId: string) => Promise<void>;
}

function getPromoteDisabledReason(
  release: AssistantReleaseSummary,
  evalState: ReleaseEvalGateState,
  canManage: boolean,
  t: (key: string, params?: Record<string, string>) => string,
): string | null {
  if (!canManage) {
    return t("qa-releases.releases.detail.promoteDisabledNoPermission");
  }
  if (release.status === "live") {
    return t("qa-releases.releases.detail.promoteDisabledLive");
  }
  if (release.status === "archived") {
    return t("qa-releases.releases.detail.promoteDisabledArchived");
  }
  if (evalState !== "passed") {
    return t("qa-releases.releases.detail.promoteDisabledEvalGate", {
      digest: release.snapshotDigest.slice(0, 12),
    });
  }
  return null;
}

export function ReleasePromoteControls({
  release,
  allReleases,
  evalState,
  canManage,
  runningEval,
  promoting,
  rollingBack,
  onRunEval,
  onPromote,
  onRollback,
}: ReleasePromoteControlsProps) {
  const { t } = useTranslation("quills");
  const [confirmRollback, setConfirmRollback] = useState(false);

  const disabledReason = getPromoteDisabledReason(
    release,
    evalState,
    canManage,
    t,
  );
  const promoteDisabled = Boolean(disabledReason) || promoting;
  const allowRollback = canManage && canRollbackRelease(release, allReleases);
  const isActive = release.status === "live" || release.status === "canary";

  return (
    <>
      <TooltipProvider>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!canManage || runningEval}
            onClick={() => onRunEval(release.id)}
          >
            <FlaskConical className="size-3.5" aria-hidden="true" />
            {runningEval
              ? t("qa-releases.releases.detail.runningEval")
              : t("qa-releases.releases.detail.runEvalButton")}
          </Button>
          <ReleasePromoteButtons
            release={release}
            disabledReason={disabledReason}
            promoteDisabled={promoteDisabled}
            onPromote={onPromote}
          />
          {allowRollback ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={rollingBack}
              onClick={() => setConfirmRollback(true)}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {isActive
                ? t("qa-releases.releases.detail.rollbackButton")
                : t("qa-releases.releases.detail.restoreButton")}
            </Button>
          ) : null}
        </div>
      </TooltipProvider>

      <ConfirmDialog
        open={confirmRollback}
        onOpenChange={setConfirmRollback}
        title={t("qa-releases.releases.detail.rollbackTitle")}
        description={t("qa-releases.releases.detail.rollbackDescription")}
        confirmLabel={t("qa-releases.releases.detail.rollbackConfirm")}
        pendingLabel={t("qa-releases.releases.detail.rollingBack")}
        pending={rollingBack}
        onConfirm={() => {
          void onRollback(release.id).then(() => setConfirmRollback(false));
        }}
      />
    </>
  );
}
