import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetWorkflow } from "../../hooks/team/use-get-workflow";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { SettingsPage } from "../../ui/upstream";
import { RuleEditor } from "./rule-editor";
import { RuleStatus } from "./rule-status";
import { useRuleOptions } from "./use-rule-options";

export interface SettingsAutomationRulePageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

function canInspect(
  team: ReturnType<typeof useTeamRuntime>,
  workspaceId: string,
  workflowId: string,
) {
  return (
    team.workspaceId === workspaceId &&
    !team.permissionsLoading &&
    team.permissions.manageSettings &&
    Boolean(workflowId || team.permissions.update)
  );
}

function useRulePage(workspaceId: string, workflowId: string) {
  const team = useTeamRuntime();
  const allowed = canInspect(team, workspaceId, workflowId);
  const query = useGetWorkflow(
    { param: { workspaceId: allowed ? workspaceId : "", workflowId } },
    team.viewer,
  );
  const lookups = useRuleOptions(allowed);
  const queries = workflowId ? [query, ...lookups.queries] : lookups.queries;
  const loading =
    team.permissionsLoading || (allowed && queries.some((q) => q.isPending));
  const errors = queries.flatMap((q) => (q.error ? [q.error] : []));
  const blocking = errors.find(
    (error) => error.kind !== "failed" && error.kind !== "rateLimited",
  );
  const show =
    allowed && !blocking && queries.every((q) => q.data !== undefined);
  const workflow = query.data;
  async function isCurrent() {
    const result = await query.refetch();
    if (result.error) return null;
    return Boolean(
      workflow &&
      result.data &&
      result.data.updatedAt === workflow.updatedAt &&
      result.data.status === workflow.status,
    );
  }
  return {
    loading,
    show,
    workflow,
    problem: allowed ? (blocking ?? errors[0]) : { kind: "noAccess" as const },
    retry: () => {
      for (const q of queries) if (q.error) void q.refetch();
    },
    scope: JSON.stringify([workspaceId, team.viewer.id, workflowId]),
    source: {
      workflow,
      options: lookups.options,
      refresh: lookups.refresh,
      isCurrent,
      offline: errors.length > 0,
    },
  };
}

export function SettingsAutomationRulePage({
  params,
  workspaceId,
}: SettingsAutomationRulePageProps) {
  const { t } = useTranslation("quills");
  const workflowId =
    params.workflowId === "new" ? "" : (params.workflowId ?? "");
  const { loading, show, workflow, problem, retry, scope, source } =
    useRulePage(workspaceId, workflowId);
  const title =
    show && workflow
      ? workflow.name
      : workflowId
        ? t("automation.edit")
        : t("automation.new");
  return (
    <PageFrame
      titleKey="automation.edit"
      displayTitle={title}
      variant="app"
      landmark={false}
    >
      <SettingsPage
        className="max-w-4xl space-y-6"
        title={<span className="block wrap-anywhere">{title}</span>}
        actions={show && <RuleStatus status={workflow?.status ?? "draft"} />}
        description={
          <Link
            className="inline-flex items-center gap-1 hover:text-foreground"
            to={teamHref(workspaceId, "/settings/automation")}
          >
            <ArrowLeft className="size-3.5" />
            {t("automation.title")}
          </Link>
        }
      >
        <TeamStateView loading={loading} problem={problem} onRetry={retry}>
          {null}
        </TeamStateView>
        {show && <RuleEditor key={scope} {...source} />}
      </SettingsPage>
    </PageFrame>
  );
}
