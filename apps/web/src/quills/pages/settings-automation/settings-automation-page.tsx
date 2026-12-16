import { Link, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetWorkflowEffectiveness } from "../../hooks/team/use-get-workflow-effectiveness";
import { useListWorkflows } from "../../hooks/team/use-list-workflows";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { Button, SettingsPage } from "../../ui/upstream";
import { ruleOptions } from "../settings-automation-rule/rule-options";
import { useListConversationTags } from "../../hooks/team/use-list-conversation-tags";
import { useListTeams } from "../../hooks/team/use-list-teams";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useListConversationAttributes } from "../../hooks/team/use-list-conversation-attributes";
import { RuleList } from "./rule-list";

export interface SettingsAutomationPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

function useRuleCatalog(enabled: boolean) {
  const { workspaceId, viewer } = useTeamRuntime();
  const param = { workspaceId: enabled ? workspaceId : "" };
  const list = useListWorkflows({ param }, viewer);
  const results = useGetWorkflowEffectiveness(
    { param, query: { days: "7" } },
    viewer,
  );
  const rules = list.data?.workflows ?? [];
  const lookup = { workspaceId: enabled && rules.length ? workspaceId : "" };
  const tags = useListConversationTags({ param: lookup, query: {} }, viewer);
  const teams = useListTeams({ param: lookup }, viewer);
  const people = useListPrincipals(
    { param: lookup, query: { limit: "100" } },
    viewer,
  );
  const attributes = useListConversationAttributes(
    { param: lookup, query: {} },
    viewer,
  );
  const queries = [
    list,
    results,
    ...(rules.length ? [tags, teams, people, attributes] : []),
  ];
  return {
    rules,
    counts: results.data?.workflows ?? [],
    options: ruleOptions(tags.data, teams.data, people.data, attributes.data),
    loading: enabled && queries.some((query) => query.isPending),
    problem: queries.find((query) => query.error)?.error ?? null,
    retry: () => {
      for (const query of queries) if (query.error) void query.refetch();
    },
    refresh: () => void list.refetch(),
  };
}

export function SettingsAutomationPage({
  workspaceId,
}: SettingsAutomationPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const navigate = useNavigate();
  const allowed =
    team.workspaceId === workspaceId &&
    !team.permissionsLoading &&
    team.permissions.manageSettings;
  const { rules, counts, options, loading, problem, retry, refresh } =
    useRuleCatalog(allowed);
  const accessible = allowed && !problem;
  const create =
    accessible && team.permissions.update
      ? () =>
          void navigate({
            to: teamHref(workspaceId, "/settings/automation/new"),
          })
      : undefined;
  return (
    <PageFrame titleKey="automation.title" variant="app" landmark={false}>
      <SettingsPage
        title={t("automation.title")}
        description={t("automation.orderHelp")}
        className="max-w-5xl space-y-6"
        actions={
          accessible && (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                className="text-sm underline underline-offset-4"
                to={teamHref(workspaceId, "/settings/conversations/workflows")}
              >
                {t("automation.advanced")}
              </Link>
              {create && (
                <Button size="sm" onClick={create}>
                  <Plus />
                  {t("automation.new")}
                </Button>
              )}
            </div>
          )
        }
      >
        <TeamStateView
          loading={team.permissionsLoading || loading}
          problem={allowed ? problem : { kind: "noAccess" }}
          onRetry={allowed ? retry : undefined}
        >
          {allowed && (
            <RuleList
              key={JSON.stringify([workspaceId, team.viewer.id])}
              rules={rules}
              counts={counts}
              options={options}
              onNew={create}
              refresh={refresh}
            />
          )}
        </TeamStateView>
      </SettingsPage>
    </PageFrame>
  );
}
