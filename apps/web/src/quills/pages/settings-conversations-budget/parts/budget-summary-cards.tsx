import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetAssistantBudgetResponse } from "../../../api/team/get-assistant-budget";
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
  config?: GetAssistantBudgetResponse["config"];
}

const DEGRADE_MODE_KEY: Record<string, string> = {
  normal: "ai-studio.budget.degradeModes.normal",
  pause: "ai-studio.budget.degradeModes.pause",
  draft_mode: "ai-studio.budget.degradeModes.draft_mode",
  cheaper_model: "ai-studio.budget.degradeModes.cheaper_model",
};

const DEGRADED_REASON_KEY: Record<string, string> = {
  daily_usd_cap_reached:
    "ai-studio.budget.degradedReasons.daily_usd_cap_reached",
  monthly_usd_cap_reached:
    "ai-studio.budget.degradedReasons.monthly_usd_cap_reached",
  monthly_token_cap_reached:
    "ai-studio.budget.degradedReasons.monthly_token_cap_reached",
};

const PROGRESS_WIDTH_STEPS = [
  "w-0",
  "w-[5%]",
  "w-[10%]",
  "w-[15%]",
  "w-[20%]",
  "w-[25%]",
  "w-[30%]",
  "w-[35%]",
  "w-[40%]",
  "w-[45%]",
  "w-[50%]",
  "w-[55%]",
  "w-[60%]",
  "w-[65%]",
  "w-[70%]",
  "w-[75%]",
  "w-[80%]",
  "w-[85%]",
  "w-[90%]",
  "w-[95%]",
  "w-full",
] as const;

function formatUsd(amount: number) {
  return `$${amount.toFixed(amount < 1 && amount > 0 ? 4 : 2)}`;
}

function progressWidthClass(percent: number) {
  const clamped = Math.min(100, Math.max(0, percent));
  return PROGRESS_WIDTH_STEPS[Math.round(clamped / 5)] ?? "w-0";
}

function hasAnyConfiguredCap(
  config: GetAssistantBudgetResponse["config"] | undefined,
  usagePercent: number,
) {
  if (!config) return usagePercent > 0;
  return (
    config.dailyCapUsd !== null ||
    config.monthlyCapUsd !== null ||
    config.monthlyTokenCap !== null
  );
}

function progressToneClass(degraded: boolean, alertTriggered: boolean) {
  if (degraded) return "bg-destructive";
  return alertTriggered ? "bg-warning" : "bg-primary";
}

export function BudgetSummaryCards({ usage, config }: BudgetSummaryCardsProps) {
  const { t } = useTranslation("quills");
  const degraded = usage.degradedMode !== "normal";
  const hasConfiguredCap = hasAnyConfiguredCap(config, usage.usagePercent);
  const formattedPercent =
    usage.usagePercent > 0 ? usage.usagePercent.toFixed(1) : "0";
  const modeKey = DEGRADE_MODE_KEY[usage.degradedMode];
  const reasonKey = usage.reason ? DEGRADED_REASON_KEY[usage.reason] : null;
  const alertTitle = degraded
    ? t("ai-studio.budget.degradedBannerTitle", {
        mode: modeKey ? t(modeKey) : usage.degradedMode,
      })
    : t("ai-studio.budget.alertBannerTitle");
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
          <AlertTitle>{alertTitle}</AlertTitle>
          {usage.reason ? (
            <AlertDescription>
              {reasonKey ? t(reasonKey) : usage.reason}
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
              {hasConfiguredCap
                ? t("ai-studio.budget.capUsagePercent", {
                    percent: formattedPercent,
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
                progressWidthClass(usage.usagePercent),
                progressToneClass(degraded, usage.alertTriggered),
              )}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
