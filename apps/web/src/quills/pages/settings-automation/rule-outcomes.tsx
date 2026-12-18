import { useTranslation } from "react-i18next";
import { shortDate } from "../../core/short-date";
import { useListWorkflowRuns } from "../../hooks/team/use-list-workflow-runs";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { cn } from "../../ui/upstream";
import type { WorkflowEffectiveness } from "../settings-conversations-workflows/workflow-api-types";

export interface RuleOutcomesProps {
  workflowId: string;
  counts?: WorkflowEffectiveness["workflows"][number];
}

/** Effectiveness has counts but no timestamp. Fetch one latest run for each
 * row on the visible page only. */
export function RuleOutcomes({ workflowId, counts }: RuleOutcomesProps) {
  const { t, i18n } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const last = useListWorkflowRuns(
    { param: { workspaceId, workflowId }, query: { limit: "1" } },
    viewer,
  );
  const date = last.data?.runs[0]?.startedAt;
  return (
    <div className="grid gap-1 text-xs text-muted-foreground tabular-nums sm:text-end">
      <div className="flex flex-wrap gap-x-2 sm:justify-end">
        <span>{t("automation.runs", { count: counts?.started ?? 0 })}</span>
        <span>{t("automation.done", { count: counts?.completed ?? 0 })}</span>
        <span className={cn(counts?.interrupted && "text-destructive")}>
          {t("automation.interrupted", { count: counts?.interrupted ?? 0 })}
        </span>
      </div>
      {last.error ? (
        <TeamStateView problem={last.error} onRetry={() => void last.refetch()}>
          {null}
        </TeamStateView>
      ) : last.isPending ? (
        <span>{t("automation.loadingRun")}</span>
      ) : date ? (
        <time
          dateTime={date}
          title={new Date(date).toLocaleString(i18n.language)}
        >
          {t("automation.lastRun", { time: shortDate(date, i18n.language) })}
        </time>
      ) : (
        <span>{t("automation.never")}</span>
      )}
    </div>
  );
}
