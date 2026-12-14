import { useTranslation } from "react-i18next";
import type { GetAssistantBudgetResponse } from "../../../api/team/get-assistant-budget";
import { SettingsCard } from "../../../ui/upstream";

export interface SpendBarChartProps {
  byStep: GetAssistantBudgetResponse["usage"]["byStep"];
}

const STEP_LABELS: Record<string, string> = {
  qa_grader: "QA Grader",
  customer_agent: "Customer Agent",
  copilot: "Copilot",
  copilot_transform: "Copilot Transform",
  conversation_summary: "Conversation Summary",
  operator: "Operator",
};

const STEP_ACRONYMS: Record<string, string> = {
  ai: "AI",
  api: "API",
  kb: "KB",
  qa: "QA",
  sla: "SLA",
  sms: "SMS",
};

export function formatStepLabel(step: string): string {
  const normalized = step.trim().toLowerCase();
  const mapped = STEP_LABELS[normalized];
  if (mapped) return mapped;
  return normalized
    .split(/[_-\s]+/)
    .filter(Boolean)
    .map(
      (word) =>
        STEP_ACRONYMS[word] ??
        `${word.charAt(0).toUpperCase()}${word.slice(1)}`,
    )
    .join(" ");
}

function formatUsd(amount: number) {
  return `$${amount.toFixed(amount < 1 && amount > 0 ? 4 : 2)}`;
}

function barWidth(value: number, max: number) {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(2, Math.min(100, Math.round((value / max) * 100)));
}

function computeChartRows(byStep: SpendBarChartProps["byStep"]) {
  const totalSpend = byStep.reduce((sum, row) => sum + row.spendUsd, 0);
  const totalCalls = byStep.reduce((sum, row) => sum + row.calls, 0);
  const maxSpend = byStep.reduce((max, row) => Math.max(max, row.spendUsd), 0);
  const maxCalls = byStep.reduce((max, row) => Math.max(max, row.calls), 0);
  const rows = byStep.map((row) => ({
    step: row.step,
    label: formatStepLabel(row.step),
    calls: row.calls,
    spendLabel: formatUsd(row.spendUsd),
    share: totalSpend > 0 ? Math.round((row.spendUsd / totalSpend) * 100) : 0,
    bars: [
      { id: "s-bg", y: 0, w: 100, h: 6, rx: 3, tone: "fill-muted" },
      {
        id: "s",
        y: 0,
        w: barWidth(row.spendUsd, maxSpend),
        h: 6,
        rx: 3,
        tone: "fill-primary",
      },
      { id: "c-bg", y: 8, w: 100, h: 4, rx: 2, tone: "fill-muted" },
      {
        id: "c",
        y: 8,
        w: barWidth(row.calls, maxCalls),
        h: 4,
        rx: 2,
        tone: "fill-muted-foreground/50",
      },
    ],
  }));
  return { totalSpend, totalCalls, rows };
}

export function SpendBarChart({ byStep }: SpendBarChartProps) {
  const { t } = useTranslation("quills");
  const { totalSpend, totalCalls, rows } = computeChartRows(byStep);

  return (
    <SettingsCard>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5 text-xs">
        <span className="font-medium text-muted-foreground">
          {t("ai-studio.budget.chartTitle")}
        </span>
        {rows.length > 0 ? (
          <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-primary"
                aria-hidden="true"
              />
              {t("ai-studio.budget.chartLegendSpend")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-muted-foreground/50"
                aria-hidden="true"
              />
              {t("ai-studio.budget.chartLegendCalls")}
            </span>
            <span className="font-mono tabular-nums">
              {t("ai-studio.budget.chartSummary", {
                spend: formatUsd(totalSpend),
                calls: totalCalls.toLocaleString(),
              })}
            </span>
          </div>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-muted-foreground">
          {t("ai-studio.budget.noUsageYet")}
        </p>
      ) : (
        <div className="space-y-3 p-4">
          {rows.map((row) => (
            <div key={row.step} className="space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-foreground" title={row.step}>
                  {row.label}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  <span className="font-mono text-foreground">
                    {row.spendLabel}
                  </span>
                  {` (${row.share}%) · ${t("ai-studio.budget.chartCallsCount", { count: row.calls })}`}
                </span>
              </div>
              <svg
                viewBox="0 0 100 12"
                preserveAspectRatio="none"
                className="block h-3 w-full"
                role="img"
                aria-label={t("ai-studio.budget.chartBarAriaLabel", {
                  step: row.label,
                  spend: row.spendLabel,
                  share: row.share,
                  calls: row.calls.toLocaleString(),
                })}
              >
                {row.bars.map((b) => (
                  <rect
                    key={b.id}
                    x={0}
                    y={b.y}
                    width={b.w}
                    height={b.h}
                    rx={b.rx}
                    className={b.tone}
                  />
                ))}
              </svg>
            </div>
          ))}
        </div>
      )}
    </SettingsCard>
  );
}
