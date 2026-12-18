import { useState } from "react";
import { HcPeriod } from "./hc-period";
import { HcReasons } from "./hc-reasons";
import { exportInsights } from "../insights-csv";
import { useTranslation } from "react-i18next";
import { useCreateHelpCenterSearchSynonym } from "../../../hooks/team/use-create-help-center-search-synonym";
import { useDeleteHelpCenterSearchSynonym } from "../../../hooks/team/use-delete-help-center-search-synonym";
import { useGetHelpCenterSearchInsights } from "../../../hooks/team/use-get-help-center-search-insights";
import { useListHelpCenterArticlePerformance } from "../../../hooks/team/use-list-help-center-article-performance";
import { useListHelpCenterSearchSynonyms } from "../../../hooks/team/use-list-help-center-search-synonyms";
import { useListHelpCenterSearchTerms } from "../../../hooks/team/use-list-help-center-search-terms";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { HcMetrics } from "./hc-metrics";
import { toast } from "../../../ui/upstream";
import { HcInsightsTables } from "./hc-insights-tables";
import { HcSynonymsCard } from "./hc-synonyms-card";

export interface HcInsightsTabProps {
  workspaceId: string;
  onDraft?: (term: string) => void;
}

export function HcInsightsTab({ workspaceId, onDraft }: HcInsightsTabProps) {
  const { t } = useTranslation("quills");
  const [article, inspect] = useState<{ id: string; title: string } | null>(
    null,
  );
  const {
    permissions,
    period,
    days,
    rows,
    insights,
    terms,
    perf,
    synonyms,
    createSyn,
    deleteSyn,
  } = useInsights(workspaceId);
  return (
    <div className="grid gap-4">
      <HcPeriod {...period} />
      {terms.data && terms.data.days < Number(days) && (
        <p role="status">
          {t("hcInsights.window", { count: terms.data.days })}
        </p>
      )}
      <TeamStateView
        loading={[insights, terms, perf].some((query) => query.isLoading)}
        problem={[insights, terms, perf].find((query) => query.error)?.error}
        onRetry={() => {
          void insights.refetch();
          void terms.refetch();
          void perf.refetch();
        }}
      >
        <div className="flex flex-col gap-4">
          {insights.data && <HcMetrics data={insights.data} />}{" "}
          <HcInsightsTables
            {...rows}
            zeroClickQueries={insights.data?.zeroClickQueries ?? []}
            create={permissions.create ? onDraft : undefined}
            onAddSynonym={
              permissions.update
                ? (term) => {
                    const target = window.prompt(
                      t("hcInsights.addSynonymPrompt", {
                        defaultValue: `Add synonym(s) for "${term}" (comma-separated):`,
                        term,
                      }),
                    );
                    if (!target?.trim()) return;
                    const list = target
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    if (!list.length) return;
                    void createSyn
                      .mutateAsync({
                        param: { workspaceId },
                        json: { term, synonyms: list },
                      })
                      .then(() =>
                        toast.success(
                          t("content-admin.hc.insights.synonymSaved"),
                        ),
                      )
                      .catch(() =>
                        toast.error(
                          t("hcInsights.addSynonymFailed", {
                            defaultValue: "Could not save synonym.",
                          }),
                        ),
                      );
                  }
                : undefined
            }
            inspect={inspect}
          />
          {article && (
            <HcReasons
              article={article}
              days={days}
              close={() => inspect(null)}
            />
          )}
          <TeamStateView
            problem={synonyms.error}
            loading={synonyms.isLoading}
            onRetry={() => void synonyms.refetch()}
          >
            <HcSynonymsCard
              items={synonyms.data?.items ?? []}
              busy={
                !permissions.update ||
                createSyn.isPending ||
                deleteSyn.isPending
              }
              onCreate={async (term, list) => {
                await createSyn.mutateAsync({
                  param: { workspaceId },
                  json: { term, synonyms: list },
                });
                toast.success(t("content-admin.hc.insights.synonymSaved"));
              }}
              onDelete={async (synonymId) => {
                await deleteSyn.mutateAsync({
                  param: { workspaceId, synonymId },
                });
                toast.success(t("content-admin.hc.insights.synonymDeleted"));
              }}
            />
          </TeamStateView>
        </div>
      </TeamStateView>
    </div>
  );
}

function useInsights(workspaceId: string) {
  const { viewer, permissions } = useTeamRuntime();
  const [days, setDays] = useState("30");
  const [unanswered, setUnanswered] = useState(false);
  const [least, setLeast] = useState(false);

  const insights = useGetHelpCenterSearchInsights(
    { param: { workspaceId }, query: { days, limit: "20" } },
    viewer,
  );
  const terms = useListHelpCenterSearchTerms(
    {
      param: { workspaceId },
      query: { days, noResults: unanswered ? "true" : "false", limit: "20" },
    },
    viewer,
  );
  const perf = useListHelpCenterArticlePerformance(
    {
      param: { workspaceId },
      query: { days, order: least ? "least" : "most", limit: "20" },
    },
    viewer,
  );
  const synonyms = useListHelpCenterSearchSynonyms(
    { param: { workspaceId } },
    viewer,
  );
  const createSyn = useCreateHelpCenterSearchSynonym(viewer);
  const deleteSyn = useDeleteHelpCenterSearchSynonym(viewer);

  const rows = {
    terms: terms.data?.terms ?? [],
    articles: perf.data?.articles ?? [],
  };
  const data = terms.data;
  const period = {
    days,
    setDays,
    unanswered,
    setUnanswered,
    least,
    setLeast,
    download:
      data && perf.data ? () => exportInsights(rows, data.days) : undefined,
  };
  return {
    permissions,
    period,
    days,
    rows,
    insights,
    terms,
    perf,
    synonyms,
    createSyn,
    deleteSyn,
  };
}
