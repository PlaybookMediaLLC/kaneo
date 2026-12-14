import { useTranslation } from "react-i18next";
import { useCreateWorkflow } from "../../hooks/team/use-create-workflow";
import { useDeleteWorkflow } from "../../hooks/team/use-delete-workflow";
import { usePauseWorkflow } from "../../hooks/team/use-pause-workflow";
import { usePublishWorkflow } from "../../hooks/team/use-publish-workflow";
import { useReorderWorkflows } from "../../hooks/team/use-reorder-workflows";
import { useUpdateWorkflow } from "../../hooks/team/use-update-workflow";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import type {
  WorkflowGraphInput,
  WorkflowTriggerType,
} from "./workflow-api-types";
import { createInitialGraph, toApiGraph } from "./workflow-types";

export interface WorkflowSavePayload {
  name: string;
  triggerType: WorkflowTriggerType;
  graph: WorkflowGraphInput;
}

async function runWorkflowMutation<T>(
  work: () => Promise<T>,
  successKey: string,
  t: (key: string) => string,
) {
  try {
    const res = await work();
    toast.success(t(successKey));
    return res;
  } catch {
    toast.error(t("support-ops.workflows.toast.failed"));
    return null;
  }
}

export function useWorkflowMutations(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const create = useCreateWorkflow(viewer);
  const update = useUpdateWorkflow(viewer);
  const remove = useDeleteWorkflow(viewer);
  const reorder = useReorderWorkflows(viewer);
  const publish = usePublishWorkflow(viewer);
  const pause = usePauseWorkflow(viewer);
  const go = <T>(work: () => Promise<T>, key: string) =>
    runWorkflowMutation(work, key, t);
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
