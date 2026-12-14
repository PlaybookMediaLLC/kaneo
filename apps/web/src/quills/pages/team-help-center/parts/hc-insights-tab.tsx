import { useTranslation } from "react-i18next";
import { useCreateHelpCenterSearchSynonym } from "../../../hooks/team/use-create-help-center-search-synonym";
import { useDeleteHelpCenterSearchSynonym } from "../../../hooks/team/use-delete-help-center-search-synonym";
import { useGetHelpCenterSearchInsights } from "../../../hooks/team/use-get-help-center-search-insights";
import { useListHelpCenterArticlePerformance } from "../../../hooks/team/use-list-help-center-article-performance";
import { useListHelpCenterSearchSynonyms } from "../../../hooks/team/use-list-help-center-search-synonyms";
import { useListHelpCenterSearchTerms } from "../../../hooks/team/use-list-help-center-search-terms";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { Card, CardContent, toast } from "../../../ui/upstream";
import { HcInsightsTables } from "./hc-insights-tables";
import { HcSynonymsCard } from "./hc-synonyms-card";

export interface HcInsightsTabProps {
  workspaceId: string;
}

export function HcInsightsTab({ workspaceId }: HcInsightsTabProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const insights = useGetHelpCenterSearchInsights(
    { param: { workspaceId }, query: { days: "30", limit: "20" } },
    viewer,
  );
  const terms = useListHelpCenterSearchTerms(
    { param: { workspaceId }, query: { days: "30", limit: "20" } },
    viewer,
  );
  const perf = useListHelpCenterArticlePerformance(
    { param: { workspaceId }, query: { limit: "20" } },
    viewer,
  );
  const synonyms = useListHelpCenterSearchSynonyms(
    { param: { workspaceId } },
    viewer,
  );
  const createSyn = useCreateHelpCenterSearchSynonym(viewer);
  const deleteSyn = useDeleteHelpCenterSearchSynonym(viewer);

  const data = insights.data;
  const ctr = data ? `${Math.round(data.clickThroughRate * 100)}%` : "0%";
  const metrics = [
    {
      label: t("content-admin.hc.insights.totalSearches"),
      value: String(data?.totalSearches ?? 0),
    },
    { label: t("content-admin.hc.insights.ctr"), value: ctr },
    {
      label: t("content-admin.hc.insights.zeroResults"),
      value: String(data?.zeroResultCount ?? 0),
    },
    {
      label: t("content-admin.hc.insights.zeroClicks"),
      value: String(data?.zeroClickQueries.length ?? 0),
    },
  ];

  return (
    <TeamStateView
      loading={insights.isLoading}
      problem={insights.error ?? null}
      onRetry={() => void insights.refetch()}
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <Card key={metric.label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{metric.label}</p>
                <p className="mt-1 text-2xl font-semibold text-foreground">
                  {metric.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
        <HcInsightsTables
          terms={terms.data?.terms ?? []}
          articles={perf.data?.articles ?? []}
        />
        <HcSynonymsCard
          items={synonyms.data?.items ?? []}
          busy={createSyn.isPending || deleteSyn.isPending}
          onCreate={async (term, list) => {
            await createSyn.mutateAsync({
              param: { workspaceId },
              json: { term, synonyms: list },
            });
            toast.success(t("content-admin.hc.insights.synonymSaved"));
          }}
          onDelete={async (synonymId) => {
            await deleteSyn.mutateAsync({ param: { workspaceId, synonymId } });
            toast.success(t("content-admin.hc.insights.synonymDeleted"));
          }}
        />
      </div>
    </TeamStateView>
  );
}
