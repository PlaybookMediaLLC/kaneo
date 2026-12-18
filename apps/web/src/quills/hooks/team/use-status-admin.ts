import { useTeamRuntime } from "../../team/runtime";
import { useAddStatusSubscriber } from "./use-add-status-subscriber";
import { useCreateStatusComponent } from "./use-create-status-component";
import { useCreateStatusGroup } from "./use-create-status-group";
import { useCreateStatusIncident } from "./use-create-status-incident";
import { useCreateStatusTemplate } from "./use-create-status-template";
import { useDeleteStatusComponent } from "./use-delete-status-component";
import { useDeleteStatusGroup } from "./use-delete-status-group";
import { useDeleteStatusIncident } from "./use-delete-status-incident";
import { useDeleteStatusTemplate } from "./use-delete-status-template";
import { useGetStatusSettings } from "./use-get-status-settings";
import { useGetStatusSummary } from "./use-get-status-summary";
import { useImportStatusSubscribers } from "./use-import-status-subscribers";
import { useListStatusComponents } from "./use-list-status-components";
import { usePostStatusIncidentUpdate } from "./use-post-status-incident-update";
import { useRemoveStatusSubscriber } from "./use-remove-status-subscriber";
import { useReorderStatusComponents } from "./use-reorder-status-components";
import { useReorderStatusGroups } from "./use-reorder-status-groups";
import { useStartStatusMaintenance } from "./use-start-status-maintenance";
import { useUpdateStatusComponent } from "./use-update-status-component";
import { useUpdateStatusGroup } from "./use-update-status-group";
import { useUpdateStatusSettings } from "./use-update-status-settings";
import { useUpdateStatusTemplate } from "./use-update-status-template";

export function useStatusAdmin(workspaceId: string) {
  const { viewer, permissions } = useTeamRuntime();
  const summary = useGetStatusSummary({ param: { workspaceId } }, viewer);
  const components = useListStatusComponents(
    { param: { workspaceId } },
    viewer,
  );
  const settings = useGetStatusSettings({ param: { workspaceId } }, viewer);

  return {
    viewer,
    permissions,
    summary,
    components,
    settings,
    createIncident: useCreateStatusIncident(viewer),
    postIncidentUpdate: usePostStatusIncidentUpdate(viewer),
    startMaintenance: useStartStatusMaintenance(viewer),
    deleteIncident: useDeleteStatusIncident(viewer),
    createGroup: useCreateStatusGroup(viewer),
    updateGroup: useUpdateStatusGroup(viewer),
    deleteGroup: useDeleteStatusGroup(viewer),
    reorderGroups: useReorderStatusGroups(viewer),
    createComponent: useCreateStatusComponent(viewer),
    updateComponent: useUpdateStatusComponent(viewer),
    deleteComponent: useDeleteStatusComponent(viewer),
    reorderComponents: useReorderStatusComponents(viewer),
    createTemplate: useCreateStatusTemplate(viewer),
    updateTemplate: useUpdateStatusTemplate(viewer),
    deleteTemplate: useDeleteStatusTemplate(viewer),
    addSubscriber: useAddStatusSubscriber(viewer),
    importSubscribers: useImportStatusSubscribers(viewer),
    removeSubscriber: useRemoveStatusSubscriber(viewer),
    updateSettings: useUpdateStatusSettings(viewer),
  };
}
