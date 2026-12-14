import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFlagHelpCenterArticleStale } from "../../../hooks/team/use-flag-help-center-article-stale";
import { useListHelpCenterReviewQueue } from "../../../hooks/team/use-list-help-center-review-queue";
import { useMarkHelpCenterArticleReviewed } from "../../../hooks/team/use-mark-help-center-article-reviewed";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { EmptyState } from "../../../ui/empty-state";
import { Input, Label, Switch, toast } from "../../../ui/upstream";
import { HcFreshnessRow, type StaleReason } from "./hc-freshness-row";

export interface HcFreshnessTabProps {
  workspaceId: string;
}

function errorKey(err: unknown) {
  return (err as { kind?: string } | null)?.kind === "noAccess"
    ? "settings.saveDenied"
    : "content-admin.common.actionFailed";
}

export function HcFreshnessTab({ workspaceId }: HcFreshnessTabProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [includeAll, setIncludeAll] = useState(false);
  const [nextReviewDays, setNextReviewDays] = useState("90");

  const queue = useListHelpCenterReviewQueue(
    {
      param: { workspaceId },
      query: { includeAll: includeAll ? "true" : "false", limit: "50" },
    },
    viewer,
  );
  const markReviewed = useMarkHelpCenterArticleReviewed(viewer);
  const flagStale = useFlagHelpCenterArticleStale(viewer);
  const items = queue.data?.items ?? [];

  const handleReview = async (articleId: string) => {
    const days = Math.max(1, Math.min(730, Number(nextReviewDays) || 90));
    try {
      await markReviewed.mutateAsync({
        param: { workspaceId, articleId },
        json: { nextReviewDays: days },
      });
      toast.success(t("content-admin.hc.freshness.reviewedToast"));
    } catch (err) {
      toast.error(t(errorKey(err)));
    }
  };

  const handleFlag = async (
    articleId: string,
    reason: StaleReason,
    details?: string,
  ) => {
    try {
      await flagStale.mutateAsync({
        param: { workspaceId, articleId },
        json: { reason, details },
      });
      toast.success(t("content-admin.hc.freshness.flaggedToast"));
    } catch (err) {
      toast.error(t(errorKey(err)));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Switch
            id="hc-fresh-all"
            checked={includeAll}
            onCheckedChange={setIncludeAll}
          />
          <Label htmlFor="hc-fresh-all">
            {t("content-admin.hc.freshness.includeAll")}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="hc-fresh-days">
            {t("content-admin.hc.freshness.nextReviewDays")}
          </Label>
          <Input
            id="hc-fresh-days"
            type="number"
            className="w-24"
            value={nextReviewDays}
            onChange={(e) => setNextReviewDays(e.target.value)}
          />
        </div>
      </div>

      <TeamStateView
        loading={queue.isLoading}
        problem={queue.error ?? null}
        onRetry={() => void queue.refetch()}
      >
        {items.length === 0 ? (
          <EmptyState
            title={t("content-admin.hc.freshness.emptyTitle")}
            description={t("content-admin.hc.freshness.emptyDescription")}
          />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {items.map((item) => (
              <HcFreshnessRow
                key={item.id}
                item={item}
                reviewBusy={markReviewed.isPending}
                flagBusy={flagStale.isPending}
                onMarkReviewed={() => void handleReview(item.id)}
                onFlagStale={(reason, details) =>
                  handleFlag(item.id, reason, details)
                }
              />
            ))}
          </div>
        )}
      </TeamStateView>
    </div>
  );
}
