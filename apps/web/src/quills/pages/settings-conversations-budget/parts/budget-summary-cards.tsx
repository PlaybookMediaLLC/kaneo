import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetAssistantBudgetResponse } from "../../../api/team/assistant-budget";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
} from "../../../ui/upstream";

export interface BudgetSummaryCardsProps {
  usage: GetAssistantBudgetResponse["usage"];
}

function formatUsd(amount: number) {
  return `$${amount.toFixed(amount < 1 && amount > 0 ? 4 : 2)}`;
}

export function BudgetSummaryCards({ usage }: BudgetSummaryCardsProps) {
  const { t } = useTranslation("quills");
  const cappedPercent = Math.min(100, Math.max(0, usage.usagePercent));
  const degraded = usage.degradedMode !== "normal";
  const metrics = [
    {
      key: "daily",
      label: t("ai-studio.budget.dailySpend"),
      value: formatUsd(usage.dailySpendUsd),
    },
    {
      key: "monthly",
      label: t("ai-studio.budget.monthlySpend"),
      value: formatUsd(usage.monthlySpendUsd),
    },
    {
      key: "projected",
      label: t("ai-studio.budget.projectedSpend"),
      value: formatUsd(usage.projectedMonthlySpendUsd),
    },
    {
      key: "tokens",
      label: t("ai-studio.budget.monthlyTokens"),
      value: usage.monthlyTokens.toLocaleString(),
    },
  ];

  return (
    <div className="space-y-4">
      {degraded || usage.alertTriggered ? (
        <Alert variant={degraded ? "error" : "warning"}>
          <AlertTriangle aria-hidden="true" className="size-4" />
          <AlertTitle>
            {degraded
              ? t("ai-studio.budget.degradedBannerTitle", {
                  mode: t(
                    `ai-studio.budget.degradeModes.${usage.degradedMode}`,
                  ),
                })
              : t("ai-studio.budget.alertBannerTitle")}
          </AlertTitle>
          {usage.reason ? (
            <AlertDescription>
              {t(`ai-studio.budget.degradedReasons.${usage.reason}`, {
                defaultValue: usage.reason,
              })}
            </AlertDescription>
          ) : null}
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.key}>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {metric.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold tabular-nums">
                {metric.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-2 py-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">
              {t("ai-studio.budget.capUsage")}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {usage.usagePercent > 0
                ? t("ai-studio.budget.capUsagePercent", {
                    percent: usage.usagePercent.toFixed(1),
                  })
                : t("ai-studio.budget.noCapSet")}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={Math.round(usage.usagePercent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("ai-studio.budget.capUsage")}
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn(
                "h-full transition-all",
                degraded
                  ? "bg-destructive"
                  : usage.alertTriggered
                    ? "bg-warning"
                    : "bg-primary",
              )}
              style={{ width: `${cappedPercent}%` }}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
