import { FlaskConical, Rocket, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { AssistantReleaseSummary } from "../../api/team/assistant-releases";
import {
  Button,
  ConfirmDialog,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../ui/upstream";
import {
  canRollbackRelease,
  type ReleaseEvalGateState,
} from "./release-helpers";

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

function PromoteActionButton({
  label,
  disabled,
  reason,
  variant,
  onClick,
}: {
  label: string;
  disabled: boolean;
  reason: string | null;
  variant: "default" | "outline";
  onClick: () => void;
}) {
  const button = (
    <Button
      type="button"
      size="sm"
      variant={variant}
      disabled={disabled}
      onClick={onClick}
    >
      <Rocket className="size-3.5" aria-hidden="true" />
      {label}
    </Button>
  );

  if (!reason) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{button}</span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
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
          <PromoteActionButton
            label={t("qa-releases.releases.detail.promoteCanary10")}
            disabled={
              promoteDisabled ||
              (release.status === "canary" && release.rolloutPercent === 10)
            }
            reason={disabledReason}
            variant="outline"
            onClick={() => onPromote(release.id, "canary", 10)}
          />
          <PromoteActionButton
            label={t("qa-releases.releases.detail.promoteCanary50")}
            disabled={
              promoteDisabled ||
              (release.status === "canary" && release.rolloutPercent === 50)
            }
            reason={disabledReason}
            variant="outline"
            onClick={() => onPromote(release.id, "canary", 50)}
          />
          <PromoteActionButton
            label={t("qa-releases.releases.detail.promoteLive100")}
            disabled={promoteDisabled}
            reason={disabledReason}
            variant="default"
            onClick={() => onPromote(release.id, "live", 100)}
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
