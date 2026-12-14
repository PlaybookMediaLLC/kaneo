import { useMutation } from "@tanstack/react-query";
import { KeyRound, Sparkles, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { StatusBadge } from "@/components/settings/status-badge";
import { Button } from "@/components/ui/button";
import { AI_REPLIES_TOPUP } from "@/constants/billing";
import { createBillingCheckout } from "@/fetchers/billing/create-checkout";
import type { BillingAiReplies } from "@/fetchers/billing/get-billing";

type AiRepliesMeterCardProps = {
  workspaceId: string | undefined;
  aiReplies: BillingAiReplies;
  memberLimit?: number | null;
  canManage: boolean;
};

function computeUsagePercent(aiReplies: BillingAiReplies): number | null {
  if (!aiReplies.included || aiReplies.used === undefined) return null;
  return Math.min(100, Math.round((aiReplies.used / aiReplies.included) * 100));
}

export function AiRepliesMeterCard({
  workspaceId,
  aiReplies,
  memberLimit,
  canManage,
}: AiRepliesMeterCardProps) {
  const { t } = useTranslation();
  const topup = useMutation({
    mutationFn: () =>
      createBillingCheckout({
        workspaceId: workspaceId as string,
        kind: AI_REPLIES_TOPUP.kind,
      }),
    onSuccess: ({ checkoutUrl }) => {
      window.location.href = checkoutUrl;
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings:billing.aiReplies.topupFailed"),
      );
    },
  });

  const includedLabel =
    aiReplies.included === null
      ? t("settings:billing.aiReplies.customAllowance")
      : t("settings:billing.aiReplies.includedPerMonth", {
          count: aiReplies.included,
        });
  const usedPct = computeUsagePercent(aiReplies);
  const canTopup = canManage && Boolean(workspaceId) && !topup.isPending;

  return (
    <SettingsCard>
      <SettingsRow
        icon={
          aiReplies.byokExempt ? (
            <KeyRound aria-hidden="true" />
          ) : (
            <Sparkles aria-hidden="true" />
          )
        }
        title={t("settings:billing.aiReplies.title")}
        badge={
          aiReplies.byokExempt ? (
            <StatusBadge tone="success">
              {t("settings:billing.aiReplies.byokBadge")}
            </StatusBadge>
          ) : null
        }
        description={
          aiReplies.byokExempt
            ? t("settings:billing.aiReplies.byokDescription")
            : includedLabel
        }
      >
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canTopup}
          loading={topup.isPending}
          onClick={() => topup.mutate()}
        >
          <Zap className="size-3.5" aria-hidden="true" />
          {t("settings:billing.aiReplies.buyTopup", {
            replies: AI_REPLIES_TOPUP.replies.toLocaleString("en-US"),
            price: AI_REPLIES_TOPUP.priceDisplay,
          })}
        </Button>
      </SettingsRow>

      <div className="flex flex-col gap-2 px-4 py-3 text-xs text-muted-foreground">
        {usedPct !== null ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span>
                {t("settings:billing.aiReplies.usageSummary", {
                  used: (aiReplies.used ?? 0).toLocaleString("en-US"),
                  included: (aiReplies.included ?? 0).toLocaleString("en-US"),
                })}
              </span>
              <span>{usedPct}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={usedPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("settings:billing.aiReplies.progressLabel")}
              className="h-2 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${usedPct}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {t("settings:billing.aiReplies.overageRemaining", {
              count: aiReplies.overageRemaining,
            })}
          </span>
          {memberLimit ? (
            <span>
              {t("settings:billing.aiReplies.memberLimit", {
                count: memberLimit,
              })}
            </span>
          ) : null}
        </div>
      </div>
    </SettingsCard>
  );
}
