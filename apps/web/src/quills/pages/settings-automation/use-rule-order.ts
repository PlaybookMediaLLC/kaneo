import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDeleteWorkflow } from "../../hooks/team/use-delete-workflow";
import { useReorderWorkflows } from "../../hooks/team/use-reorder-workflows";
import { useTeamRuntime } from "../../team/runtime";
import { useListSelection } from "../../ui/inbox/use-list-selection";
import { toast } from "../../ui/upstream";
import { dropOrder, shiftOrder } from "./rule-order";

export function useRuleOrder(ids: string[], refresh: () => void) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const reorder = useReorderWorkflows(viewer);
  const remove = useDeleteWorkflow(viewer);
  const selection = useListSelection(ids);
  const [target, setTarget] = useState<string>();
  const busy = remove.isPending || reorder.isPending;
  const up = shiftOrder(ids, selection.selected, -1);
  const down = shiftOrder(ids, selection.selected, 1);

  function apply(workflowIds: string[] | null) {
    if (!workflowIds || busy) return;
    reorder.mutate(
      { param: { workspaceId }, json: { workflowIds } },
      {
        onSuccess: () =>
          toast.success(t("support-ops.workflows.toast.reordered")),
        onError: refresh,
      },
    );
  }
  function confirm() {
    if (!target || !ids.includes(target) || busy) return;
    remove.mutate(
      { param: { workspaceId, workflowId: target } },
      {
        onSuccess: () => {
          // Keep this row suspended until the refreshed catalog drops it.
          selection.clear();
          toast.success(t("support-ops.workflows.toast.deleted"));
        },
        onError: refresh,
      },
    );
  }
  return {
    busy,
    selection,
    problem: reorder.error,
    target,
    confirm,
    deleteError: remove.error,
    ask: (id?: string) => {
      if (!busy) {
        remove.reset();
        setTarget(id);
      }
    },
    drop: (from: string, to: string) => apply(dropOrder(ids, from, to)),
    move: (id: string, direction: 1 | -1) =>
      apply(shiftOrder(ids, new Set([id]), direction)),
    up: up && !busy ? () => apply(up) : undefined,
    down: down && !busy ? () => apply(down) : undefined,
  };
}
