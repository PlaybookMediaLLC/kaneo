import { useTranslation } from "react-i18next";
import type { Viewer } from "../../../core/types";
import { useCreateStatusComponent } from "../../../hooks/team/use-create-status-component";
import { useCreateStatusGroup } from "../../../hooks/team/use-create-status-group";
import { useDeleteStatusComponent } from "../../../hooks/team/use-delete-status-component";
import { useDeleteStatusGroup } from "../../../hooks/team/use-delete-status-group";
import { useListStatusComponents } from "../../../hooks/team/use-list-status-components";
import { useReorderStatusComponents } from "../../../hooks/team/use-reorder-status-components";
import { useReorderStatusGroups } from "../../../hooks/team/use-reorder-status-groups";
import { useUpdateStatusComponent } from "../../../hooks/team/use-update-status-component";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { toast } from "../../../ui/upstream";
import {
  statusMutationErrorKey,
  swapOrder,
  type ComponentStatusValue,
} from "../status-labels";
import { StatusComponentCreators } from "./status-component-creators";
import { StatusGroupCard } from "./status-group-card";

export interface StatusComponentsTabProps {
  workspaceId: string;
}

async function runToastMutation(
  task: () => Promise<unknown>,
  t: (key: string) => string,
  fallback:
    | "content-admin.common.saveFailed"
    | "content-admin.common.actionFailed",
  successKey?: string,
) {
  try {
    await task();
    if (successKey) toast.success(t(successKey));
  } catch (err) {
    toast.error(t(statusMutationErrorKey(err, fallback)));
  }
}

function useGroupMutations(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const createGroup = useCreateStatusGroup(viewer);
  const deleteGroup = useDeleteStatusGroup(viewer);
  const reorderGroups = useReorderStatusGroups(viewer);
  return {
    groupBusy: createGroup.isPending,
    reorderGroups: (groupIds: string[]) =>
      void runToastMutation(
        () =>
          reorderGroups.mutateAsync({
            param: { workspaceId },
            json: { groupIds },
          }),
        t,
        "content-admin.common.saveFailed",
      ),
    removeGroup: (groupId: string) =>
      void runToastMutation(
        () => deleteGroup.mutateAsync({ param: { workspaceId, groupId } }),
        t,
        "content-admin.common.actionFailed",
      ),
    createGroup: (name: string) =>
      runToastMutation(
        () =>
          createGroup.mutateAsync({ param: { workspaceId }, json: { name } }),
        t,
        "content-admin.common.saveFailed",
        "content-admin.status.components.groupCreated",
      ),
  };
}

function useComponentMutations(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const createComp = useCreateStatusComponent(viewer);
  const updateComp = useUpdateStatusComponent(viewer);
  const deleteComp = useDeleteStatusComponent(viewer);
  const reorderComps = useReorderStatusComponents(viewer);
  return {
    compBusy: createComp.isPending,
    reorderComps: (componentIds: string[]) =>
      void runToastMutation(
        () =>
          reorderComps.mutateAsync({
            param: { workspaceId },
            json: { componentIds },
          }),
        t,
        "content-admin.common.saveFailed",
      ),
    setStatus: (componentId: string, status: ComponentStatusValue) =>
      void runToastMutation(
        () =>
          updateComp.mutateAsync({
            param: { workspaceId, componentId },
            json: { status },
          }),
        t,
        "content-admin.common.saveFailed",
        "content-admin.status.components.statusSaved",
      ),
    removeComp: (componentId: string) =>
      void runToastMutation(
        () => deleteComp.mutateAsync({ param: { workspaceId, componentId } }),
        t,
        "content-admin.common.actionFailed",
      ),
    createComponent: (json: {
      name: string;
      description?: string;
      groupId: string | null;
    }) =>
      runToastMutation(
        () => createComp.mutateAsync({ param: { workspaceId }, json }),
        t,
        "content-admin.common.saveFailed",
        "content-admin.status.components.createdToast",
      ),
  };
}

export function StatusComponentsTab({ workspaceId }: StatusComponentsTabProps) {
  const { t } = useTranslation("quills");
  const { viewer, permissions } = useTeamRuntime();
  const tree = useListStatusComponents({ param: { workspaceId } }, viewer);
  const groupActions = useGroupMutations(workspaceId, viewer);
  const compActions = useComponentMutations(workspaceId, viewer);

  const groups = tree.data?.groups ?? [];
  const ungrouped = tree.data?.ungrouped ?? [];
  const allCompIds = [
    ...groups.flatMap((g) => g.components.map((c) => c.id)),
    ...ungrouped.map((c) => c.id),
  ];

  const moveComp = (id: string, dir: -1 | 1) => {
    const next = swapOrder(allCompIds, id, dir);
    if (next) compActions.reorderComps(next);
  };
  const moveGroup = (id: string, dir: -1 | 1) => {
    const next = swapOrder(
      groups.map((g) => g.id),
      id,
      dir,
    );
    if (next) groupActions.reorderGroups(next);
  };

  return (
    <TeamStateView
      loading={tree.isLoading}
      problem={tree.error ?? null}
      onRetry={() => void tree.refetch()}
    >
      <div className="flex flex-col gap-4">
        {permissions.manageSettings ? (
          <StatusComponentCreators
            groups={groups}
            compBusy={compActions.compBusy}
            groupBusy={groupActions.groupBusy}
            onCreateComponent={compActions.createComponent}
            onCreateGroup={groupActions.createGroup}
          />
        ) : null}
        {groups.map((group, gi) => (
          <StatusGroupCard
            key={group.id}
            title={group.name}
            components={group.components}
            allComponentIds={allCompIds}
            canManage={permissions.manageSettings}
            groupControls={{
              canMoveUp: gi > 0,
              canMoveDown: gi < groups.length - 1,
              onMove: (dir) => moveGroup(group.id, dir),
              onDelete: () => groupActions.removeGroup(group.id),
            }}
            onStatusChange={compActions.setStatus}
            onMoveComponent={moveComp}
            onDeleteComponent={compActions.removeComp}
          />
        ))}
        {ungrouped.length > 0 ? (
          <StatusGroupCard
            title={t("content-admin.status.components.ungrouped")}
            components={ungrouped}
            allComponentIds={allCompIds}
            canManage={permissions.manageSettings}
            onStatusChange={compActions.setStatus}
            onMoveComponent={moveComp}
            onDeleteComponent={compActions.removeComp}
          />
        ) : null}
      </div>
    </TeamStateView>
  );
}
