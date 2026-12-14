import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../ui/upstream";
import { canRollbackRelease } from "./release-helpers";
import { ReleaseStatusSlot } from "./release-status-slot";
import type { AssistantReleaseSummary } from "./release-types";

export interface ReleaseStatusBannerProps {
  liveRelease: AssistantReleaseSummary | null;
  canaryRelease: AssistantReleaseSummary | null;
  allReleases: AssistantReleaseSummary[];
  canManage: boolean;
  rollingBack: boolean;
  onRollback: (releaseId: string) => Promise<void>;
}

export function ReleaseStatusBanner({
  liveRelease,
  canaryRelease,
  allReleases,
  canManage,
  rollingBack,
  onRollback,
}: ReleaseStatusBannerProps) {
  const { t } = useTranslation("quills");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const rollbackSource = canaryRelease ?? liveRelease;
  const rollbackAllowed = Boolean(
    canManage &&
    rollbackSource &&
    canRollbackRelease(rollbackSource, allReleases),
  );

  const rollbackButton = (
    <Button
      type="button"
      size="sm"
      variant="destructive"
      disabled={!rollbackAllowed || rollingBack}
      onClick={() => setConfirmOpen(true)}
    >
      <RotateCcw className="size-3.5" aria-hidden="true" />
      {t("qa-releases.releases.banner.rollbackButton")}
    </Button>
  );

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <CardTitle className="text-sm font-medium">
            {t("qa-releases.releases.banner.title")}
          </CardTitle>
          {rollbackSource ? (
            rollbackAllowed ? (
              rollbackButton
            ) : (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex">{rollbackButton}</span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {canManage
                      ? t("qa-releases.releases.banner.rollbackTooltipNoParent")
                      : t(
                          "qa-releases.releases.detail.promoteDisabledNoPermission",
                        )}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )
          ) : null}
        </CardHeader>
        <CardContent className="grid gap-3 pt-0 sm:grid-cols-2">
          <ReleaseStatusSlot
            label={t("qa-releases.releases.banner.liveLabel")}
            tone="success"
            release={liveRelease}
            emptyText={t("qa-releases.releases.banner.noLive")}
          />
          <ReleaseStatusSlot
            label={t("qa-releases.releases.banner.canaryLabel", {
              percent: canaryRelease?.rolloutPercent ?? 0,
            })}
            tone="warning"
            release={canaryRelease}
            emptyText={t("qa-releases.releases.banner.noCanary")}
          />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("qa-releases.releases.detail.rollbackTitle")}
        description={t("qa-releases.releases.detail.rollbackDescription")}
        confirmLabel={t("qa-releases.releases.detail.rollbackConfirm")}
        pendingLabel={t("qa-releases.releases.detail.rollingBack")}
        pending={rollingBack}
        onConfirm={() => {
          if (!rollbackSource) return;
          void onRollback(rollbackSource.id).then(() => setConfirmOpen(false));
        }}
      />
    </>
  );
}
