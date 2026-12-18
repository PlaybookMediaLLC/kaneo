import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetCsatReportRequest } from "../../../api/team/get-csat-report";
import { useGetCsatReport } from "../../../hooks/team/use-get-csat-report";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { Button } from "../../../ui/upstream";
import { CsatSummary } from "./csat-summary";
import { CsatBreakdown } from "./csat-breakdown";
import { CsatResponses } from "./csat-responses";
import { CsatRequests } from "./csat-requests";
import { ReopenRateCard } from "./reopen-rate-card";

export type CsatInsightsProps = {
  workspaceId: string;
  from: string;
  to: string;
};
type Filter = { name: string; query: Partial<GetCsatReportRequest["query"]> };

export function CsatInsights({ workspaceId, from, to }: CsatInsightsProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [filter, setFilter] = useState<Filter>();
  const query = { from, to, ...filter?.query };
  const report = useGetCsatReport(
    { param: { workspaceId }, query },
    team.viewer,
  );
  const data = report.data;
  return (
    <div className="max-w-4xl space-y-6 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t("insights.csat.title")}</h2>
        {filter && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setFilter(undefined)}
          >
            {t("insights.csat.clear", { name: filter.name })}
          </Button>
        )}
      </div>
      <TeamStateView
        loading={report.isPending}
        problem={report.error}
        onRetry={() => void report.refetch()}
      >
        {data && (
          <>
            <CsatSummary report={data} />
            {data.summary.ratings > 0 ? (
              <CsatBreakdown report={data} onFilter={setFilter} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("insights.csat.none")}
              </p>
            )}
            <CsatResponses workspaceId={workspaceId} query={query} />
          </>
        )}
      </TeamStateView>
      <ReopenRateCard workspaceId={workspaceId} />
      {team.permissions.manageSettings && (
        <CsatRequests workspaceId={workspaceId} />
      )}
    </div>
  );
}
