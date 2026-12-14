import { useTranslation } from "react-i18next";
import { ToggleGroup, ToggleGroupItem } from "../../ui/upstream";
import type { OperatorOverviewResponse } from "./operator-api-types";
import { OperatorPrioritiesCard } from "./operator-priorities-card";
import { OperatorSpikesCard } from "./operator-spikes-card";
import {
  OPERATOR_WINDOW_KEY,
  OPERATOR_WINDOWS,
  type OperatorWindowDays,
  type ProposalDraftSeed,
} from "./operator-types";

export interface OperatorOverviewStripProps {
  windowDays: OperatorWindowDays;
  onWindowChange: (days: OperatorWindowDays) => void;
  overview: OperatorOverviewResponse | undefined;
  onDraftFromPriority: (seed: ProposalDraftSeed) => void;
}

function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

export function OperatorOverviewStrip({
  windowDays,
  onWindowChange,
  overview,
  onDraftFromPriority,
}: OperatorOverviewStripProps) {
  const { t } = useTranslation("quills");

  const handleWindowValue = (values: string[]) => {
    const next = Number(values[0]);
    if (next === 7 || next === 14 || next === 30) onWindowChange(next);
  };

  const summary = overview?.summary;
  const cards = summary
    ? [
        {
          key: "conversations",
          label: t("operator.metrics.conversations"),
          value: String(summary.conversations),
        },
        {
          key: "aiInvolvements",
          label: t("operator.metrics.aiInvolvements"),
          value: String(summary.aiInvolvements),
        },
        {
          key: "escalationRate",
          label: t("operator.metrics.escalationRate"),
          value: formatPercent(summary.escalationRate),
        },
        {
          key: "averageQaScore",
          label: t("operator.metrics.averageQaScore"),
          value:
            summary.averageQaScore === null
              ? t("operator.metrics.noScore")
              : `${summary.averageQaScore.toFixed(1)}%`,
        },
        {
          key: "flaggedQaCount",
          label: t("operator.metrics.flaggedQaCount"),
          value: String(summary.flaggedQaCount),
        },
        {
          key: "pendingKnowledgeSuggestions",
          label: t("operator.metrics.pendingKnowledgeSuggestions"),
          value: String(summary.pendingKnowledgeSuggestions),
        },
        {
          key: "pendingFeedbackSignals",
          label: t("operator.metrics.pendingFeedbackSignals"),
          value: String(summary.pendingFeedbackSignals),
        },
        {
          key: "pendingProposals",
          label: t("operator.metrics.pendingProposals"),
          value: String(summary.pendingProposals),
        },
      ]
    : [];

  return (
    <section className="space-y-3" aria-label={t("operator.window.label")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t("operator.description")}
        </p>
        <ToggleGroup
          variant="outline"
          size="sm"
          value={[String(windowDays)]}
          onValueChange={handleWindowValue}
          aria-label={t("operator.window.label")}
        >
          {OPERATOR_WINDOWS.map((days) => (
            <ToggleGroupItem key={days} value={String(days)}>
              {t(OPERATOR_WINDOW_KEY[days])}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {overview ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-8">
            {cards.map((card) => (
              <div
                key={card.key}
                className="rounded-lg border border-border bg-card px-3 py-2.5"
              >
                <p className="truncate text-xs text-muted-foreground">
                  {card.label}
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                  {card.value}
                </p>
              </div>
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <OperatorSpikesCard spikes={overview.spikes} />
            <OperatorPrioritiesCard
              priorities={overview.priorities}
              onDraftFromPriority={onDraftFromPriority}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
