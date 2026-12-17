import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useCreateGuidanceRule } from "../../hooks/team/use-create-guidance-rule";
import { useDeleteGuidanceRule } from "../../hooks/team/use-delete-guidance-rule";
import { useGetGuidanceRuleStats } from "../../hooks/team/use-get-guidance-rule-stats";
import { useListGuidanceRules } from "../../hooks/team/use-list-guidance-rules";
import { useReorderGuidanceRules } from "../../hooks/team/use-reorder-guidance-rules";
import { useUpdateGuidanceRule } from "../../hooks/team/use-update-guidance-rule";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import { swapGuidanceRuleIds } from "./guardrails-helpers";
import type {
  GuidanceAgentFilter,
  GuidanceRuleFormValues,
  GuidanceRuleItem,
} from "./guardrails.type";

function toProblem(error: unknown): PortalProblem {
  if (typeof error === "object" && error !== null && "kind" in error) {
    return error as PortalProblem;
  }
  return { kind: "failed" };
}

function useGuidanceQueries(workspaceId: string, filter: GuidanceAgentFilter) {
  const { viewer } = useTeamRuntime();
  const allQuery = useListGuidanceRules(
    { param: { workspaceId }, query: {} },
    viewer,
  );
  const filteredQuery = useListGuidanceRules(
    {
      param: { workspaceId },
      query: filter === "all" ? {} : { agent: filter },
    },
    viewer,
  );
  const statsQuery = useGetGuidanceRuleStats(
    { param: { workspaceId } },
    viewer,
  );
  const activeQuery = filter === "all" ? allQuery : filteredQuery;
  const statsById = new Map(
    (statsQuery.data?.items ?? []).map((item) => [
      item.ruleId,
      item.appliedCount,
    ]),
  );

  return {
    activeQuery,
    items: activeQuery.data?.items ?? [],
    allRules: allQuery.data?.items ?? [],
    statsById,
  };
}

function useGuidanceSaveAndToggle(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const createRule = useCreateGuidanceRule(viewer);
  const updateRule = useUpdateGuidanceRule(viewer);

  const save = async (
    editing: GuidanceRuleItem | null,
    values: GuidanceRuleFormValues,
  ): Promise<PortalProblem | void> => {
    try {
      if (editing) {
        await updateRule.mutateAsync({
          param: { workspaceId, ruleId: editing.id },
          json: values,
        });
        toast.success(t("ai-studio.guardrails.guidance.updated"));
      } else {
        await createRule.mutateAsync({ param: { workspaceId }, json: values });
        toast.success(t("ai-studio.guardrails.guidance.created"));
      }
    } catch (error) {
      return toProblem(error);
    }
  };

  const toggleRule = async (rule: GuidanceRuleItem, enabled: boolean) => {
    try {
      await updateRule.mutateAsync({
        param: { workspaceId, ruleId: rule.id },
        json: { enabled },
      });
    } catch {
      toast.error(t("ai-studio.common.saveFailed"));
    }
  };

  return { save, toggleRule };
}

function useGuidanceMutations(
  workspaceId: string,
  allRules: GuidanceRuleItem[],
  items: GuidanceRuleItem[],
) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const deleteRule = useDeleteGuidanceRule(viewer);
  const reorderRules = useReorderGuidanceRules(viewer);
  const { save, toggleRule } = useGuidanceSaveAndToggle(workspaceId);

  const moveRule = async (
    ruleId: string,
    direction: "up" | "down" | number,
  ) => {
    const nextIds = swapGuidanceRuleIds(allRules, items, ruleId, direction);
    if (!nextIds) return;
    try {
      await reorderRules.mutateAsync({
        param: { workspaceId },
        json: { ruleIds: nextIds },
      });
      toast.success(t("ai-studio.guardrails.guidance.reordered"));
    } catch {
      toast.error(t("ai-studio.common.saveFailed"));
    }
  };

  const remove = async (ruleId: string): Promise<boolean> => {
    try {
      await deleteRule.mutateAsync({ param: { workspaceId, ruleId } });
      toast.success(t("ai-studio.guardrails.guidance.deleted"));
      return true;
    } catch {
      toast.error(t("ai-studio.common.deleteFailed"));
      return false;
    }
  };

  return {
    reordering: reorderRules.isPending,
    deleting: deleteRule.isPending,
    save,
    toggleRule,
    moveRule,
    remove,
  };
}

export function useGuidanceSectionState(workspaceId: string) {
  const team = useTeamRuntime();
  const [filter, setFilter] = useState<GuidanceAgentFilter>("all");
  const { activeQuery, items, allRules, statsById } = useGuidanceQueries(
    workspaceId,
    filter,
  );
  const mutations = useGuidanceMutations(workspaceId, allRules, items);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GuidanceRuleItem | null>(null);
  const [toDelete, setToDelete] = useState<GuidanceRuleItem | null>(null);

  const openEditor = (rule: GuidanceRuleItem | null) => {
    setEditing(rule);
    setDialogOpen(true);
  };

  const handleSave = async (
    values: GuidanceRuleFormValues,
  ): Promise<PortalProblem | void> => {
    const problem = await mutations.save(editing, values);
    if (!problem) setDialogOpen(false);
    return problem;
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    if (await mutations.remove(toDelete.id)) setToDelete(null);
  };

  return {
    canManage: team.permissions.manageSettings,
    filter,
    setFilter,
    activeQuery,
    items,
    statsById,
    reordering: mutations.reordering,
    deleting: mutations.deleting,
    dialogOpen,
    setDialogOpen,
    editing,
    toDelete,
    setToDelete,
    openEditor,
    handleSave,
    toggleRule: mutations.toggleRule,
    moveRule: mutations.moveRule,
    handleDelete,
  };
}
