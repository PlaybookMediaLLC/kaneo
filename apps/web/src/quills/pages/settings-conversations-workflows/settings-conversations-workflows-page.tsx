import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetWorkflowEffectiveness } from "../../hooks/team/use-get-workflow-effectiveness";
import { useListConversationTags } from "../../hooks/team/use-list-conversation-tags";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useListTeams } from "../../hooks/team/use-list-teams";
import { useListWorkflows } from "../../hooks/team/use-list-workflows";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { Button, SettingsNote, SettingsPage } from "../../ui/upstream";
import type { MacroActionOptions } from "../settings-conversations-macros/macro-action-row";
import { WorkflowDialogs } from "./parts/workflow-dialogs";
import { useWorkflowMutations } from "./use-workflow-mutations";
import type { AutomationWorkflow } from "./workflow-api-types";
import { WorkflowEditorShell } from "./workflow-editor-shell";
import { WorkflowListPanel } from "./workflow-list-panel";
import { reorderWorkflowIds } from "./workflow-types";

export interface SettingsConversationsWorkflowsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

function useWorkflowActionOptions(workspaceId: string): MacroActionOptions {
  const { viewer } = useTeamRuntime();
  const param = { workspaceId };
  const principals = useListPrincipals(
    { param, query: { limit: "100" } },
    viewer,
  );
  const teams = useListTeams({ param }, viewer);
  const tags = useListConversationTags({ param, query: {} }, viewer);
  return useMemo<MacroActionOptions>(
    () => ({
      teammates: (principals.data?.items ?? []).map((p) => ({
        id: p.id,
        label: p.name ?? p.id,
      })),
      teams: (teams.data?.teams ?? []).map((i) => ({
        id: i.id,
        label: i.name,
      })),
      tags: (tags.data?.items ?? []).map((tag) => ({
        id: tag.id,
        label: tag.name,
      })),
    }),
    [principals.data, teams.data, tags.data],
  );
}

/** Settings › Conversations › Automation Workflows: visual DAG builder. */
export function SettingsConversationsWorkflowsPage({
  workspaceId,
}: SettingsConversationsWorkflowsPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [days, setDays] = useState(7);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<AutomationWorkflow | null>(null);
  const workflowsQuery = useListWorkflows(
    { param: { workspaceId } },
    team.viewer,
  );
  const effectivenessQuery = useGetWorkflowEffectiveness(
    { param: { workspaceId }, query: { days: String(days) } },
    team.viewer,
  );
  const actionOptions = useWorkflowActionOptions(workspaceId);
  const actions = useWorkflowMutations(workspaceId);
  const workflows = workflowsQuery.data?.workflows ?? [];
  const active =
    workflows.find((w) => w.id === selectedId) ?? workflows[0] ?? null;

  return (
    <PageFrame
      titleKey="support-ops.workflows.title"
      variant="app"
      landmark={false}
    >
      <SettingsPage
        className="max-w-6xl"
        title={t("support-ops.workflows.title")}
        description={t("support-ops.workflows.description")}
        actions={
          canManage ? (
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              {t("support-ops.workflows.newWorkflow")}
            </Button>
          ) : null
        }
      >
        {!canManage && !workflowsQuery.isPending && !team.permissionsLoading ? (
          <SettingsNote>{t("support-ops.common.readOnlyNote")}</SettingsNote>
        ) : null}
        <TeamStateView
          loading={workflowsQuery.isPending}
          problem={workflowsQuery.error}
        >
          <WorkflowListPanel
            workflows={workflows}
            selectedId={active?.id ?? null}
            effectiveness={effectivenessQuery.data}
            effectivenessDays={days}
            canManage={canManage}
            busy={actions.busy}
            onSelect={setSelectedId}
            onMove={(index, dir) => {
              const nextIds = reorderWorkflowIds(workflows, index, dir);
              if (nextIds) void actions.reorder(nextIds);
            }}
            onPublish={(wf) => void actions.publish(wf.id)}
            onPause={(wf) => void actions.pause(wf.id)}
            onDelete={setDeleting}
            onDaysChange={setDays}
          />
          {active ? (
            <WorkflowEditorShell
              workspaceId={workspaceId}
              workflow={active}
              options={actionOptions}
              canManage={canManage}
              saving={actions.saving}
              busy={actions.busy}
              onSave={async (payload) => {
                await actions.save(active.id, payload);
              }}
              onPublish={() => void actions.publish(active.id)}
              onPause={() => void actions.pause(active.id)}
              onVersionRestored={() => void workflowsQuery.refetch()}
            />
          ) : (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              {t("support-ops.workflows.selectPrompt")}
            </p>
          )}
        </TeamStateView>
        <WorkflowDialogs
          createOpen={createOpen}
          deleting={deleting}
          creating={actions.creating}
          deletingPending={actions.deleting}
          onCreateOpenChange={setCreateOpen}
          onCloseDelete={() => setDeleting(null)}
          onCreate={async (payload) => {
            const created = await actions.create(payload);
            if (created) {
              setSelectedId(created.id);
              setCreateOpen(false);
            }
          }}
          onConfirmDelete={async () => {
            if (deleting && (await actions.remove(deleting.id))) {
              if (selectedId === deleting.id) setSelectedId(null);
              setDeleting(null);
            }
          }}
        />
      </SettingsPage>
    </PageFrame>
  );
}
