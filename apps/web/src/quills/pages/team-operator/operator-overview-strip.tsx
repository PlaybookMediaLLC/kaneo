import { AlertTriangle, Sparkles, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  OperatorOverviewResponse,
  OperatorPriorityItem,
  OperatorSpikeItem,
} from "../../api/team/operator";
import type { PortalProblem } from "../../core/types";
import { TeamStateView } from "../../team/team-state-view";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  type StatusTone,
  ToggleGroup,
  ToggleGroupItem,
} from "../../ui/upstream";
import {
  OPERATOR_WINDOWS,
  type OperatorWindowDays,
  type ProposalDraftSeed,
} from "./operator-types";

const SEVERITY_TONE: Record<OperatorSpikeItem["severity"], StatusTone> = {
  critical: "destructive",
  warning: "warning",
  info: "neutral",
};

export interface OperatorOverviewStripProps {
  windowDays: OperatorWindowDays;
  onWindowChange: (days: OperatorWindowDays) => void;
  overview: OperatorOverviewResponse | undefined;
  loading: boolean;
  problem: PortalProblem | null;
  onRetry: () => void;
  onDraftFromPriority: (seed: ProposalDraftSeed) => void;
}

function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

function buildPrioritySeed(priority: OperatorPriorityItem): ProposalDraftSeed {
  const diffAfter =
    priority.suggestedTarget === "kb_article"
      ? { title: priority.title, content: `## Summary\n\n${priority.summary}` }
      : priority.suggestedTarget === "agent_skill"
        ? {
            name: priority.title.slice(0, 80),
            whenToUse: priority.summary.slice(0, 240),
            instructions: priority.summary,
          }
        : {
            name: priority.title.slice(0, 80),
            instruction: priority.summary.slice(0, 1000),
          };
  return {
    targetType: priority.suggestedTarget,
    action: priority.suggestedAction,
    title: priority.title,
    rationale: priority.summary,
    diffAfter,
  };
}

function MetricsGrid({
  summary,
}: {
  summary: OperatorOverviewResponse["summary"];
}) {
  const { t } = useTranslation("quills");
  const cards = [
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
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-8">
      {cards.map((card) => (
        <div
          key={card.key}
          className="rounded-lg border border-border bg-card px-3 py-2.5"
        >
          <p className="truncate text-[11px] text-muted-foreground">
            {card.label}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
            {card.value}
          </p>
        </div>
      ))}
    </div>
  );
}

function SpikesCard({ spikes }: { spikes: readonly OperatorSpikeItem[] }) {
  const { t } = useTranslation("quills");
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
          <AlertTriangle className="size-4 text-warning" aria-hidden="true" />
          {t("operator.spikes.title")}
        </CardTitle>
        <Badge variant="outline" className="text-[11px]">
          {spikes.length}
        </Badge>
      </CardHeader>
      <CardContent className="pt-0">
        {spikes.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("operator.spikes.empty")}
          </p>
        ) : (
          <ul className="space-y-2">
            {spikes.map((spike) => (
              <li
                key={`${spike.metric}:${spike.bucketLabel}`}
                className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge tone={SEVERITY_TONE[spike.severity]}>
                      {t(`operator.spikes.severity.${spike.severity}`)}
                    </StatusBadge>
                    <span className="font-medium text-foreground">
                      {t(`operator.spikes.metric.${spike.metric}`)}
                    </span>
                    <span className="text-muted-foreground">
                      · {spike.bucketLabel}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{spike.summary}</p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {t("operator.spikes.baseline", {
                    mean: spike.baselineMean.toFixed(1),
                    current: spike.currentValue.toFixed(1),
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function PrioritiesCard({
  priorities,
  onDraftFromPriority,
}: {
  priorities: readonly OperatorPriorityItem[];
  onDraftFromPriority: (seed: ProposalDraftSeed) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
          <TrendingUp className="size-4 text-primary" aria-hidden="true" />
          {t("operator.priorities.title")}
        </CardTitle>
        <Badge variant="outline" className="text-[11px]">
          {priorities.length}
        </Badge>
      </CardHeader>
      <CardContent className="pt-0">
        {priorities.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("operator.priorities.empty")}
          </p>
        ) : (
          <ul className="space-y-2">
            {priorities.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge tone={SEVERITY_TONE[item.severity]}>
                      {t(`operator.spikes.severity.${item.severity}`)}
                    </StatusBadge>
                    <Badge variant="outline" className="text-[11px]">
                      {t(`operator.priorities.category.${item.category}`)}
                    </Badge>
                    <span className="font-medium text-foreground">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{item.summary}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onDraftFromPriority(buildPrioritySeed(item))}
                >
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  {t("operator.priorities.draftProposal")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function OperatorOverviewStrip({
  windowDays,
  onWindowChange,
  overview,
  loading,
  problem,
  onRetry,
  onDraftFromPriority,
}: OperatorOverviewStripProps) {
  const { t } = useTranslation("quills");

  const handleWindowValue = (values: string[]) => {
    const next = Number(values[0]);
    if (next === 7 || next === 14 || next === 30) onWindowChange(next);
  };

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
              {t(`operator.window.${days}d`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <TeamStateView loading={loading} problem={problem} onRetry={onRetry}>
        {overview ? (
          <div className="space-y-3">
            <MetricsGrid summary={overview.summary} />
            <div className="grid gap-3 lg:grid-cols-2">
              <SpikesCard spikes={overview.spikes} />
              <PrioritiesCard
                priorities={overview.priorities}
                onDraftFromPriority={onDraftFromPriority}
              />
            </div>
          </div>
        ) : null}
      </TeamStateView>
    </section>
  );
}
