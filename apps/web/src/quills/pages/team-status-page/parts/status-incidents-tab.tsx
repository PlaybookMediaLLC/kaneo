import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListStatusIncidentsResponse } from "../../../api/team/list-status-incidents";
import type { Viewer } from "../../../core/types";
import { useCreateStatusIncident } from "../../../hooks/team/use-create-status-incident";
import { useDeleteStatusIncident } from "../../../hooks/team/use-delete-status-incident";
import { useGetStatusSummary } from "../../../hooks/team/use-get-status-summary";
import { useGetStatusUptime } from "../../../hooks/team/use-get-status-uptime";
import { useListStatusComponents } from "../../../hooks/team/use-list-status-components";
import { useListStatusIncidents } from "../../../hooks/team/use-list-status-incidents";
import { useListStatusTemplates } from "../../../hooks/team/use-list-status-templates";
import { usePostStatusIncidentUpdate } from "../../../hooks/team/use-post-status-incident-update";
import { useStartStatusMaintenance } from "../../../hooks/team/use-start-status-maintenance";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { EmptyState } from "../../../ui/empty-state";
import { toast } from "../../../ui/upstream";
import { statusMutationErrorKey } from "../status-labels";
import { StatusIncidentCard } from "./status-incident-card";
import {
  StatusIncidentDialog,
  type CreateIncidentPayload,
} from "./status-incident-dialog";
import {
  StatusIncidentFilterBar,
  type IncidentStateFilter,
} from "./status-incident-filter-bar";
import { StatusUpdateDialog } from "./status-update-dialog";
import { StatusUptimeBar } from "./status-uptime-bar";

type IncidentItem = ListStatusIncidentsResponse["incidents"][number];

export interface StatusIncidentsTabProps {
  compose?: boolean;
  workspaceId: string;
}

async function runIncidentTask(
  task: () => Promise<unknown>,
  t: (key: string) => string,
  fallback:
    | "content-admin.common.saveFailed"
    | "content-admin.common.actionFailed",
  successKey?: string,
): Promise<boolean> {
  try {
    await task();
    if (successKey) toast.success(t(successKey));
    return true;
  } catch (err) {
    toast.error(t(statusMutationErrorKey(err, fallback)));
    return false;
  }
}

function useIncidentActions(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const createInc = useCreateStatusIncident(viewer);
  const postUpd = usePostStatusIncidentUpdate(viewer);
  const startMaint = useStartStatusMaintenance(viewer);
  const deleteInc = useDeleteStatusIncident(viewer);

  return {
    createBusy: createInc.isPending,
    postBusy: postUpd.isPending,
    startBusy: startMaint.isPending,
    create: (payload: CreateIncidentPayload) =>
      runIncidentTask(
        () => createInc.mutateAsync({ param: { workspaceId }, json: payload }),
        t,
        "content-admin.common.saveFailed",
        "content-admin.status.incidents.createdToast",
      ),
    start: (incidentId: string) =>
      runIncidentTask(
        () => startMaint.mutateAsync({ param: { workspaceId, incidentId } }),
        t,
        "content-admin.common.actionFailed",
        "content-admin.status.incidents.startedToast",
      ),
    remove: (incidentId: string) =>
      runIncidentTask(
        () => deleteInc.mutateAsync({ param: { workspaceId, incidentId } }),
        t,
        "content-admin.common.actionFailed",
      ),
    postUpdate: (input: {
      incidentId: string;
      status: CreateIncidentPayload["status"];
      body: string;
    }) =>
      runIncidentTask(
        () =>
          postUpd.mutateAsync({
            param: { workspaceId, incidentId: input.incidentId },
            json: { status: input.status, body: input.body },
          }),
        t,
        "content-admin.common.saveFailed",
        "content-admin.status.incidents.updatedToast",
      ),
  };
}

export function StatusIncidentsTab({
  workspaceId,
  compose,
}: StatusIncidentsTabProps) {
  const { t } = useTranslation("quills");
  const { viewer, permissions } = useTeamRuntime();
  const [stateFilter, setStateFilter] = useState<IncidentStateFilter>("all");
  const [createOpen, setCreateOpen] = useState(Boolean(compose));
  const [updating, setUpdating] = useState<IncidentItem | null>(null);

  const summary = useGetStatusSummary({ param: { workspaceId } }, viewer);
  const incidents = useListStatusIncidents(
    { param: { workspaceId }, query: { state: stateFilter, limit: "50" } },
    viewer,
  );
  const components = useListStatusComponents(
    { param: { workspaceId } },
    viewer,
  );
  const templates = useListStatusTemplates(
    { param: { workspaceId }, query: { limit: "50" } },
    viewer,
  );
  const firstCompId =
    summary.data?.groups.flatMap((g) => g.components)[0]?.id ??
    summary.data?.ungroupedComponents[0]?.id ??
    "";
  const uptime = useGetStatusUptime(
    {
      param: { workspaceId },
      query: { componentIds: firstCompId, windowDays: "90" },
    },
    viewer,
  );
  const actions = useIncidentActions(workspaceId, viewer);
  const list = incidents.data?.incidents ?? [];

  return (
    <TeamStateView
      loading={summary.isLoading || incidents.isLoading}
      problem={summary.error ?? incidents.error ?? null}
      onRetry={() => {
        void summary.refetch();
        void incidents.refetch();
      }}
    >
      <div className="flex flex-col gap-4">
        {summary.data ? (
          <StatusUptimeBar summary={summary.data} uptime={uptime.data} />
        ) : null}
        <StatusIncidentFilterBar
          stateFilter={stateFilter}
          canCreate={permissions.create}
          onFilterChange={setStateFilter}
          onCreate={() => setCreateOpen(true)}
        />
        {list.length === 0 ? (
          <EmptyState
            title={t("content-admin.status.incidents.emptyTitle")}
            description={t("content-admin.status.incidents.emptyDescription")}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {list.map((inc) => (
              <StatusIncidentCard
                key={inc.id}
                incident={inc}
                startBusy={actions.startBusy}
                onStartNow={() => void actions.start(inc.id)}
                onPostUpdate={() => setUpdating(inc)}
                onDelete={() => void actions.remove(inc.id)}
              />
            ))}
          </div>
        )}
      </div>
      {createOpen ? (
        <StatusIncidentDialog
          open={createOpen}
          componentsTree={components.data}
          templates={templates.data?.templates ?? []}
          busy={actions.createBusy}
          onOpenChange={setCreateOpen}
          onCreate={async (payload) => {
            if (await actions.create(payload)) setCreateOpen(false);
          }}
        />
      ) : null}
      <StatusUpdateDialog
        key={updating?.id ?? "closed"}
        incident={updating}
        busy={actions.postBusy}
        onClose={() => setUpdating(null)}
        onPost={async (input) => {
          if (await actions.postUpdate(input)) setUpdating(null);
        }}
      />
    </TeamStateView>
  );
}
