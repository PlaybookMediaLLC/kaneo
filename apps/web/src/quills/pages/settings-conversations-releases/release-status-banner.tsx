import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { AssistantReleaseSummary } from "../../api/team/assistant-releases";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  StatusBadge,
  type StatusTone,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../ui/upstream";
import { canRollbackRelease } from "./release-helpers";

export interface ReleaseStatusBannerProps {
  liveRelease: AssistantReleaseSummary | null;
  canaryRelease: AssistantReleaseSummary | null;
  allReleases: AssistantReleaseSummary[];
  canManage: boolean;
  rollingBack: boolean;
  onRollback: (releaseId: string) => Promise<void>;
}

function RolloutSlotCard({
  label,
  tone,
  release,
  emptyText,
}: {
  label: string;
  tone: StatusTone;
  release: AssistantReleaseSummary | null;
  emptyText: string;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-1 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <StatusBadge tone={release ? tone : "neutral"}>{label}</StatusBadge>
        {release ? (
          <Badge variant="outline" className="font-mono">
            {t("qa-releases.releases.banner.versionBadge", {
              version: release.version,
            })}
          </Badge>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        {release ? release.name : emptyText}
      </p>
    </div>
  );
}

function BannerRollbackAction({
  canManage,
  allowed,
  rollingBack,
  onTrigger,
}: {
  canManage: boolean;
  allowed: boolean;
  rollingBack: boolean;
  onTrigger: () => void;
}) {
  const { t } = useTranslation("quills");
  const button = (
    <Button
      type="button"
      size="sm"
      variant="destructive"
      disabled={!allowed || rollingBack}
      onClick={onTrigger}
    >
      <RotateCcw className="size-3.5" aria-hidden="true" />
      {t("qa-releases.releases.banner.rollbackButton")}
    </Button>
  );

  if (allowed) return button;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">{button}</span>
        </TooltipTrigger>
        <TooltipContent>
          {canManage
            ? t("qa-releases.releases.banner.rollbackTooltipNoParent")
            : t("qa-releases.releases.detail.promoteDisabledNoPermission")}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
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

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <CardTitle className="text-sm font-medium">
            {t("qa-releases.releases.banner.title")}
          </CardTitle>
          {rollbackSource ? (
            <BannerRollbackAction
              canManage={canManage}
              allowed={rollbackAllowed}
              rollingBack={rollingBack}
              onTrigger={() => setConfirmOpen(true)}
            />
          ) : null}
        </CardHeader>
        <CardContent className="grid gap-3 pt-0 sm:grid-cols-2">
          <RolloutSlotCard
            label={t("qa-releases.releases.banner.liveLabel")}
            tone="success"
            release={liveRelease}
            emptyText={t("qa-releases.releases.banner.noLive")}
          />
          <RolloutSlotCard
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
