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
import type {
  BillingAiCreditLedgerEntry,
  BillingAiReplies,
} from "@/fetchers/billing/get-billing";
import { cn } from "@/lib/cn";

type AiRepliesMeterCardProps = {
  workspaceId: string | undefined;
  aiReplies: BillingAiReplies;
  aiCreditLedger?: readonly BillingAiCreditLedgerEntry[];
  memberLimit?: number | null;
  canManage: boolean;
  billingEnabled?: boolean;
};

function computeUsagePercent(aiReplies: BillingAiReplies): number | null {
  if (!aiReplies.included || aiReplies.used === undefined) return null;
  return Math.min(100, Math.round((aiReplies.used / aiReplies.included) * 100));
}

const LEDGER_REASON_KEYS: Record<string, string> = {
  manual_grant: "settings:billing.aiReplies.ledgerReasons.creditGrant",
  demo_seed: "settings:billing.aiReplies.ledgerReasons.creditGrant",
  overage_usage: "settings:billing.aiReplies.ledgerReasons.overageUsage",
  overage_consumption: "settings:billing.aiReplies.ledgerReasons.overageUsage",
};

const LEDGER_ACRONYMS: Record<string, string> = {
  ai: "AI",
  api: "API",
};

function humanizeLedgerSlug(slug: string): string {
  return slug
    .split(/[_-\s]+/)
    .filter(Boolean)
    .map(
      (word) =>
        LEDGER_ACRONYMS[word] ??
        `${word.charAt(0).toUpperCase()}${word.slice(1)}`,
    )
    .join(" ");
}

export function formatLedgerReason(
  reason: string,
  t: (key: string, options?: Record<string, unknown>) => string,
  locale: string,
): string {
  const normalized = reason
    .trim()
    .toLowerCase()
    .replace(/^creem[_-]+/, "");
  const packMatch = /^ai[_-]replies[_-](\d+)$/.exec(normalized);
  if (packMatch) {
    const replies = Number.parseInt(packMatch[1], 10).toLocaleString(locale);
    return t("settings:billing.aiReplies.ledgerReasons.aiRepliesPack", {
      replies,
    });
  }
  const knownKey = LEDGER_REASON_KEYS[normalized];
  if (knownKey) {
    return t(knownKey);
  }
  return humanizeLedgerSlug(normalized);
}

function formatLedgerDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(locale || "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function AiUsageProgressBar({ aiReplies }: { aiReplies: BillingAiReplies }) {
  const { t } = useTranslation();
  const usedPct = computeUsagePercent(aiReplies);
  if (usedPct === null) return null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span>
          {t("settings:billing.aiReplies.usageSummary", {
            used: (aiReplies.used ?? 0).toLocaleString("en-US"),
            included: (aiReplies.included ?? 0).toLocaleString("en-US"),
          })}
        </span>
        <span className="font-medium text-foreground">{usedPct}%</span>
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
  );
}

function AiCreditLedgerList({
  entries,
}: {
  entries?: readonly BillingAiCreditLedgerEntry[];
}) {
  const { t, i18n } = useTranslation();
  if (!entries || entries.length === 0) return null;
  const locale = i18n?.language ?? "en-US";

  return (
    <div className="border-t border-border/70 pt-3">
      <p className="mb-2 text-xs font-medium text-foreground">
        {t("settings:billing.aiReplies.ledgerTitle")}
      </p>
      <ul className="divide-y divide-border/60 rounded-lg border border-border/70">
        {entries.slice(0, 10).map((entry) => {
          const positive = entry.delta >= 0;
          return (
            <li
              key={entry.id}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {formatLedgerReason(entry.reason, t, locale)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatLedgerDate(entry.createdAt, locale)}
                </p>
              </div>
              <span
                className={cn(
                  "shrink-0 font-mono text-xs font-semibold tabular-nums",
                  positive ? "text-success" : "text-muted-foreground",
                )}
              >
                {positive
                  ? `+${entry.delta.toLocaleString("en-US")}`
                  : entry.delta.toLocaleString("en-US")}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AiRepliesMeterCard({
  workspaceId,
  aiReplies,
  aiCreditLedger,
  memberLimit,
  canManage,
  billingEnabled = true,
}: AiRepliesMeterCardProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n?.language ?? "en-US";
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
          formatted: aiReplies.included.toLocaleString(locale),
        });
  const canTopup =
    billingEnabled && canManage && Boolean(workspaceId) && !topup.isPending;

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

      <div className="flex flex-col gap-3 px-4 py-3 text-xs text-muted-foreground">
        <AiUsageProgressBar aiReplies={aiReplies} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {t("settings:billing.aiReplies.overageRemaining", {
              count: aiReplies.overageRemaining,
              formatted: aiReplies.overageRemaining.toLocaleString(locale),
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
        <AiCreditLedgerList entries={aiCreditLedger} />
      </div>
    </SettingsCard>
  );
}
