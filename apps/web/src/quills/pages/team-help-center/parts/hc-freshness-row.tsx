import { CheckCircle2, Flag } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterReviewQueueResponse } from "../../../api/team/list-help-center-review-queue";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusBadge,
} from "../../../ui/upstream";

export type StaleReason =
  | "manual"
  | "review_overdue"
  | "unhelpful_spike"
  | "changelog_published"
  | "product_change";

const REASONS: StaleReason[] = [
  "manual",
  "product_change",
  "review_overdue",
  "unhelpful_spike",
  "changelog_published",
];

const STALE_REASON_LABEL_KEYS: Record<StaleReason, string> = {
  manual: "content-admin.hc.freshness.reasons.manual",
  review_overdue: "content-admin.hc.freshness.reasons.review_overdue",
  unhelpful_spike: "content-admin.hc.freshness.reasons.unhelpful_spike",
  changelog_published: "content-admin.hc.freshness.reasons.changelog_published",
  product_change: "content-admin.hc.freshness.reasons.product_change",
};

function staleReasonLabel(
  reason: string,
  t: (key: string, opts?: { defaultValue?: string }) => string,
): string {
  const key = STALE_REASON_LABEL_KEYS[reason as StaleReason];
  return key ? t(key) : reason;
}

type FreshnessItem = ListHelpCenterReviewQueueResponse["items"][number];

export interface HcFreshnessRowProps {
  item: FreshnessItem;
  reviewBusy: boolean;
  flagBusy: boolean;
  onMarkReviewed: () => void;
  onFlagStale: (reason: StaleReason, details?: string) => Promise<void>;
}

export function HcFreshnessRow({
  item,
  reviewBusy,
  flagBusy,
  onMarkReviewed,
  onFlagStale,
}: HcFreshnessRowProps) {
  const { t } = useTranslation("quills");
  const [flagging, setFlagging] = useState(false);
  const [reason, setReason] = useState<StaleReason>("manual");
  const [details, setDetails] = useState("");
  const reasonItems = REASONS.map((value) => ({
    value,
    label: t(STALE_REASON_LABEL_KEYS[value]),
  }));

  const submitFlag = async () => {
    await onFlagStale(reason, details.trim() || undefined);
    setFlagging(false);
    setDetails("");
  };

  return (
    <div className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-foreground">
              {item.title}
            </span>
            <StatusBadge tone={item.staleReason ? "warning" : "success"}>
              {item.staleReason
                ? staleReasonLabel(item.staleReason, t)
                : t("content-admin.hc.freshness.fresh")}
            </StatusBadge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("content-admin.hc.freshness.meta", {
              owner:
                item.ownerName ?? t("content-admin.hc.freshness.unassigned"),
              reviewBy: item.reviewBy
                ? item.reviewBy.slice(0, 10)
                : t("content-admin.hc.freshness.unscheduled"),
            })}
          </p>
          {item.staleDetails ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {item.staleDetails}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={reviewBusy}
            onClick={onMarkReviewed}
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            {t("content-admin.hc.freshness.markReviewed")}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => setFlagging((v) => !v)}
          >
            <Flag className="size-3.5" aria-hidden="true" />
            {t("content-admin.hc.freshness.flagStale")}
          </Button>
        </div>
      </div>
      {flagging ? (
        <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-[200px_1fr_auto]">
          <Select
            items={reasonItems}
            value={reason}
            onValueChange={(v) => setReason((v as StaleReason) ?? "manual")}
          >
            <SelectTrigger
              aria-label={t("content-admin.hc.freshness.reasonLabel")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {reasonItems.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            aria-label={t("content-admin.hc.freshness.detailsLabel")}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={t("content-admin.hc.freshness.detailsPlaceholder")}
          />
          <Button
            type="button"
            size="sm"
            loading={flagBusy}
            onClick={() => void submitFlag()}
          >
            {t("content-admin.hc.freshness.confirmFlag")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
