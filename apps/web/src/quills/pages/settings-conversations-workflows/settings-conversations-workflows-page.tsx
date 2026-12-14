import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  AutomationWorkflow,
  WorkflowGraphInput,
  WorkflowTriggerType,
} from "../../api/team/automation-workflows";
import {
  useCreateWorkflow,
  useDeleteWorkflow,
  useGetWorkflowEffectiveness,
  useListWorkflows,
  usePauseWorkflow,
  usePublishWorkflow,
  useReorderWorkflows,
  useUpdateWorkflow,
} from "../../hooks/team/use-automation-workflows";
import { useListConversationTags } from "../../hooks/team/use-list-conversation-tags";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useListTeams } from "../../hooks/team/use-list-teams";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import {
  Button,
  ConfirmDialog,
  SettingsNote,
  SettingsPage,
  toast,
} from "../../ui/upstream";
import type { MacroActionOptions } from "../settings-conversations-macros/macro-action-row";
import { WorkflowCreateDialog } from "./workflow-create-dialog";
import { WorkflowEditorShell } from "./workflow-editor-shell";
import { WorkflowListPanel } from "./workflow-list-panel";
import { createInitialGraph, toApiGraph } from "./workflow-types";

export interface SettingsConversationsWorkflowsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

function useWorkflowActionOptions(workspaceId: string): MacroActionOptions {
  const team = useTeamRuntime();
  const param = { workspaceId };
  const principals = useListPrincipals(
    { param, query: { limit: "100" } },
    team.viewer,
  );
  const teams = useListTeams({ param }, team.viewer);
  const tags = useListConversationTags({ param, query: {} }, team.viewer);

  return useMemo<MacroActionOptions>(
    () => ({
      teammates: (principals.data?.items ?? []).map((p) => ({
        id: p.id,
        label: p.name ?? p.id,
      })),
      teams: (teams.data?.teams ?? []).map((item) => ({
        id: item.id,
        label: item.name,
      })),
      tags: (tags.data?.items ?? []).map((tag) => ({
        id: tag.id,
        label: tag.name,
      })),
    }),
    [principals.data, teams.data, tags.data],
  );
}

async function runWithToast<T>(
  work: () => Promise<T>,
  okMessage: string,
  failMessage: string,
): Promise<T | null> {
  try {
    const res = await work();
    toast.success(okMessage);
    return res;
  } catch {
    toast.error(failMessage);
    return null;
  }
}

type WorkflowSavePayload = {
  name: string;
  triggerType: WorkflowTriggerType;
  graph: WorkflowGraphInput;
};

function useWorkflowMutations(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const create = useCreateWorkflow(viewer);
  const update = useUpdateWorkflow(viewer);
  const remove = useDeleteWorkflow(viewer);
  const reorder = useReorderWorkflows(viewer);
  const publish = usePublishWorkflow(viewer);
  const pause = usePauseWorkflow(viewer);
  const go = <T,>(work: () => Promise<T>, key: string) =>
    runWithToast(work, t(key), t("support-ops.workflows.toast.failed"));
  const param = { workspaceId };
  const byId = (workflowId: string) => ({ workspaceId, workflowId });

  return {
    busy: [create, update, remove, reorder, publish, pause].some(
      (m) => m.isPending,
    ),
    saving: update.isPending,
    creating: create.isPending,
    deleting: remove.isPending,
    create: (json: { name: string; triggerType: WorkflowTriggerType }) =>
      go(
        () =>
          create.mutateAsync({
            param,
            json: { ...json, graph: toApiGraph(createInitialGraph()) },
          }),
        "support-ops.workflows.toast.created",
      ),
    save: (id: string, json: WorkflowSavePayload) =>
      go(
        () => update.mutateAsync({ param: byId(id), json }),
        "support-ops.workflows.toast.saved",
      ),
    publish: (id: string) =>
      go(
        () => publish.mutateAsync({ param: byId(id) }),
        "support-ops.workflows.toast.published",
      ),
    pause: (id: string) =>
      go(
        () => pause.mutateAsync({ param: byId(id) }),
        "support-ops.workflows.toast.paused",
      ),
    remove: (id: string) =>
      go(
        () => remove.mutateAsync({ param: byId(id) }),
        "support-ops.workflows.toast.deleted",
      ),
    reorder: (workflowIds: string[]) =>
      go(
        () => reorder.mutateAsync({ param, json: { workflowIds } }),
        "support-ops.workflows.toast.reordered",
      ),
  };
}

function reorderList(
  workflows: readonly AutomationWorkflow[],
  index: number,
  direction: -1 | 1,
): string[] | null {
  const target = index + direction;
  if (target < 0 || target >= workflows.length) return null;
  const ids = workflows.map((w) => w.id);
  const [moved] = ids.splice(index, 1);
  if (!moved) return null;
  ids.splice(target, 0, moved);
  return ids;
}

function WorkflowDialogs({
  createOpen,
  deleting,
  creating,
  deletingPending,
  onCreateOpenChange,
  onCloseDelete,
  onCreate,
  onConfirmDelete,
}: {
  createOpen: boolean;
  deleting: AutomationWorkflow | null;
  creating: boolean;
  deletingPending: boolean;
  onCreateOpenChange: (open: boolean) => void;
  onCloseDelete: () => void;
  onCreate: (payload: {
    name: string;
    triggerType: WorkflowTriggerType;
  }) => Promise<void>;
  onConfirmDelete: () => Promise<void>;
}) {
  const { t } = useTranslation("quills");
  return (
    <>
      <WorkflowCreateDialog
        open={createOpen}
        saving={creating}
        onOpenChange={onCreateOpenChange}
        onSubmit={onCreate}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) onCloseDelete();
        }}
        title={t("support-ops.workflows.deleteTitle")}
        description={t("support-ops.workflows.deleteDescription", {
          name: deleting?.name ?? "",
        })}
        confirmLabel={t("support-ops.common.delete")}
        pendingLabel={t("support-ops.common.deleting")}
        pending={deletingPending}
        onConfirm={() => void onConfirmDelete()}
      />
    </>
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
        {!canManage ? (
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
              const nextIds = reorderList(workflows, index, dir);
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
