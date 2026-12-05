import { CheckCircle2, Rocket } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetVerifiedReleaseResponse } from "../../../api/team/get-verified-release";
import { Badge, Button, Checkbox, Label } from "../../../ui/upstream";
import { LinkedWorkGrid } from "./linked-work-grid";

export interface ReleaseDetailPanelProps {
  detail: GetVerifiedReleaseResponse;
  canManage: boolean;
  approving: boolean;
  onApprove: (notify: boolean) => void;
}

export function ReleaseDetailPanel({
  detail,
  canManage,
  approving,
  onApprove,
}: ReleaseDetailPanelProps) {
  const { t } = useTranslation("quills");
  const [notify, setNotify] = useState(true);
  const { release, changelog } = detail;
  const isDraft = release.status === "draft";

  return (
    <section
      aria-label={release.title}
      className="flex flex-col gap-5 rounded-lg border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono">
              {release.version}
            </Badge>
            <Badge variant={isDraft ? "secondary" : "default"}>
              {isDraft
                ? t("team-releases.detail.draftBadge")
                : t("team-releases.detail.shippedBadge")}
            </Badge>
          </div>
          <h2 className="font-semibold text-base text-foreground">
            {release.title}
          </h2>
        </div>
        {isDraft && canManage ? (
          <Button
            type="button"
            size="sm"
            disabled={approving}
            onClick={() => onApprove(notify)}
          >
            <Rocket className="size-3.5" aria-hidden="true" />
            {approving
              ? t("team-releases.detail.approving")
              : t("team-releases.detail.approveButton")}
          </Button>
        ) : null}
      </div>

      {isDraft ? (
        <div className="flex flex-col gap-2 rounded-md border border-border/70 bg-muted/30 p-3">
          <p className="text-xs text-muted-foreground">
            {t("team-releases.detail.requestersPending", {
              count: detail.pendingRequesterCount,
            })}
          </p>
          {canManage ? (
            <div className="flex items-center gap-2">
              <Checkbox
                id="release-notify-toggle"
                checked={notify}
                onCheckedChange={(checked) => setNotify(checked === true)}
              />
              <Label htmlFor="release-notify-toggle" className="text-xs">
                {t("team-releases.detail.notifyLabel")}
              </Label>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CheckCircle2 className="size-3.5 text-primary" aria-hidden="true" />
          {t("team-releases.detail.requestersNotified", {
            count: detail.notifiedCount,
          })}
        </p>
      )}

      {changelog ? (
        <div className="space-y-1.5">
          <h3 className="font-medium text-xs text-muted-foreground uppercase tracking-wide">
            {t("team-releases.detail.changelogHeading")}
          </h3>
          <div className="rounded-md border border-border/70 p-3">
            <p className="font-medium text-sm text-foreground">
              {changelog.title}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">
              {changelog.content}
            </p>
          </div>
        </div>
      ) : null}

      <LinkedWorkGrid detail={detail} />
    </section>
  );
}
