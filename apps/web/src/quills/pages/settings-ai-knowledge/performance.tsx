import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { SettingsSection, SettingsCard } from "../../ui/upstream";
import { useGetQuinnPerformance } from "../../hooks/team/use-get-quinn-performance";
import { useGetQuinnToolMetrics } from "../../hooks/team/use-get-quinn-tool-metrics";
import { useGetCopilotUsageMetrics } from "../../hooks/team/use-get-copilot-usage-metrics";

function usePerformance() {
  const [query] = useState(() => {
    const now = Date.now();
    return {
      from: new Date(now - 29 * 86400000).toISOString().slice(0, 10),
      to: new Date(now).toISOString().slice(0, 10),
    };
  });
  const { workspaceId, viewer } = useTeamRuntime();
  const input = { param: { workspaceId }, query };
  const agent = useGetQuinnPerformance(input, viewer);
  const tools = useGetQuinnToolMetrics(input, viewer);
  const copilot = useGetCopilotUsageMetrics(input, viewer);
  const all = [agent, tools, copilot];
  return {
    agent: agent.data,
    tools: tools.data,
    copilot: copilot.data,
    loading: all.some((item) => item.isPending),
    problem: all.find((item) => item.error)?.error,
    retry: () => all.forEach((item) => void item.refetch()),
  };
}

export function Performance() {
  const { t, i18n } = useTranslation("quills");
  const { agent, tools, copilot, loading, problem, retry } = usePerformance();
  const percent = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  return (
    <SettingsSection
      title={t("ai-knowledge.performance")}
      description={t("ai-knowledge.period")}
    >
      <TeamStateView loading={loading} problem={problem} onRetry={retry}>
        {agent && tools && copilot && (
          <div className="space-y-4">
            <SettingsCard>
              <dl className="grid grid-cols-2 gap-4 p-5 text-sm tabular-nums sm:grid-cols-4">
                <div>
                  <dt>{t("ai-knowledge.involved")}</dt>
                  <dd className="text-xl font-medium">{agent.involvements}</dd>
                </div>
                <div>
                  <dt>{t("ai-knowledge.rate")}</dt>
                  <dd className="text-xl font-medium">
                    {agent.involvements
                      ? percent.format(agent.resolutionRate)
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>{t("ai-knowledge.confirmed")}</dt>
                  <dd className="text-xl font-medium">
                    {agent.confirmedResolutions}
                  </dd>
                </div>
                <div>
                  <dt>{t("ai-knowledge.assumed")}</dt>
                  <dd className="text-xl font-medium">
                    {agent.assumedResolutions}
                  </dd>
                </div>
              </dl>
            </SettingsCard>
            <h3 className="text-sm font-medium">{t("ai-knowledge.tools")}</h3>
            {tools.items.map((row) => (
              <div
                key={row.toolName}
                className="flex flex-wrap justify-between gap-2 text-sm"
              >
                <span>{row.toolName}</span>
                <span>
                  {t("ai-knowledge.toolCounts", {
                    total: row.total,
                    succeeded: row.succeeded,
                    failed: row.failed,
                    denied: row.denied,
                  })}
                </span>
              </div>
            ))}
            {!tools.items.length && (
              <p className="text-sm text-muted-foreground">
                {t("ai-knowledge.noTools")}
              </p>
            )}
            <h3 className="text-sm font-medium">{t("ai-knowledge.copilot")}</h3>
            {copilot.calls.map((row) => (
              <div
                key={row.step}
                className="flex flex-wrap justify-between gap-2 text-sm"
              >
                <span>{row.step}</span>
                <span>
                  {t("ai-knowledge.callCounts", {
                    calls: row.calls,
                    failed: row.failed,
                    tokens: row.totalTokens,
                  })}
                </span>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">
              {t("ai-knowledge.insertions", {
                answers: copilot.events.answer_inserted,
                rewrites: copilot.events.transform_inserted,
                summaries: copilot.events.summary_inserted,
              })}
            </p>
          </div>
        )}
      </TeamStateView>
    </SettingsSection>
  );
}
