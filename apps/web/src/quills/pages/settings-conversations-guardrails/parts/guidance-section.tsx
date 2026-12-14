import { Plus, ScrollText } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GuidanceRuleItem } from "../../../api/team/guidance-rules";
import {
  useCreateGuidanceRule,
  useDeleteGuidanceRule,
  useGetGuidanceRuleStats,
  useListGuidanceRules,
  useReorderGuidanceRules,
  useUpdateGuidanceRule,
} from "../../../hooks/team/use-guidance-rules";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsEmpty,
  SettingsSection,
  ToggleGroup,
  ToggleGroupItem,
  toast,
} from "../../../ui/upstream";
import {
  GuidanceRuleDialog,
  type GuidanceRuleFormValues,
} from "./guidance-rule-dialog";
import { GuidanceRuleRow } from "./guidance-rule-row";

type AgentFilter = "all" | "agent" | "copilot";

function swapIds(
  allRules: GuidanceRuleItem[],
  visibleRules: GuidanceRuleItem[],
  ruleId: string,
  direction: "up" | "down",
): string[] | null {
  const index = visibleRules.findIndex((rule) => rule.id === ruleId);
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || swapIndex < 0 || swapIndex >= visibleRules.length)
    return null;
  const targetId = visibleRules[swapIndex]?.id;
  if (!targetId) return null;
  const ids = allRules.map((rule) => rule.id);
  const posA = ids.indexOf(ruleId);
  const posB = ids.indexOf(targetId);
  if (posA < 0 || posB < 0) return null;
  ids[posA] = targetId;
  ids[posB] = ruleId;
  return ids;
}

function useGuidanceMutations(workspaceId: string) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const createRule = useCreateGuidanceRule(team.viewer);
  const updateRule = useUpdateGuidanceRule(team.viewer);
  const deleteRule = useDeleteGuidanceRule(team.viewer);
  const reorderRules = useReorderGuidanceRules(team.viewer);

  const saveRule = async (
    editing: GuidanceRuleItem | null,
    values: GuidanceRuleFormValues,
  ) => {
    if (editing) {
      await updateRule.mutateAsync({
        param: { workspaceId, ruleId: editing.id },
        json: values,
      });
      toast.success(t("ai-studio.guardrails.guidance.updated"));
      return;
    }
    await createRule.mutateAsync({ param: { workspaceId }, json: values });
    toast.success(t("ai-studio.guardrails.guidance.created"));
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

  const removeRule = async (ruleId: string) => {
    await deleteRule.mutateAsync({ param: { workspaceId, ruleId } });
    toast.success(t("ai-studio.guardrails.guidance.deleted"));
  };

  return {
    reorderRules,
    saveRule,
    toggleRule,
    removeRule,
    saving: createRule.isPending || updateRule.isPending,
    deleting: deleteRule.isPending,
  };
}

function useGuidanceReorder(
  workspaceId: string,
  reorderRules: ReturnType<typeof useReorderGuidanceRules>,
) {
  const { t } = useTranslation("quills");
  return async (
    allRules: GuidanceRuleItem[],
    visibleRules: GuidanceRuleItem[],
    ruleId: string,
    direction: "up" | "down",
  ) => {
    const nextIds = swapIds(allRules, visibleRules, ruleId, direction);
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
}

function useGuidanceDialogs(mut: ReturnType<typeof useGuidanceMutations>) {
  const { t } = useTranslation("quills");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GuidanceRuleItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<GuidanceRuleItem | null>(null);

  const openEditor = (rule: GuidanceRuleItem | null) => {
    setEditing(rule);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (values: GuidanceRuleFormValues) => {
    setFormError(null);
    try {
      await mut.saveRule(editing, values);
      setDialogOpen(false);
    } catch {
      setFormError(t("ai-studio.common.saveFailed"));
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await mut.removeRule(toDelete.id);
      setToDelete(null);
    } catch {
      toast.error(t("ai-studio.common.deleteFailed"));
    }
  };

  return {
    dialogOpen,
    setDialogOpen,
    editing,
    formError,
    toDelete,
    setToDelete,
    openEditor,
    handleSave,
    handleDelete,
  };
}

function GuidanceFilterToggle({
  filter,
  onChange,
}: {
  filter: AgentFilter;
  onChange: (next: AgentFilter) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <ToggleGroup
      value={[filter]}
      aria-label={t("ai-studio.guardrails.guidance.filterLabel")}
      onValueChange={(next) => {
        const picked = next[0] as AgentFilter | undefined;
        if (picked) onChange(picked);
      }}
    >
      <ToggleGroupItem value="all">{t("ai-studio.common.all")}</ToggleGroupItem>
      <ToggleGroupItem value="agent">
        {t("ai-studio.common.agent")}
      </ToggleGroupItem>
      <ToggleGroupItem value="copilot">
        {t("ai-studio.common.copilot")}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

export function GuidanceSection({ workspaceId }: { workspaceId: string }) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const [filter, setFilter] = useState<AgentFilter>("all");
  const allQuery = useListGuidanceRules(
    { param: { workspaceId }, query: {} },
    team.viewer,
  );
  const filteredQuery = useListGuidanceRules(
    {
      param: { workspaceId },
      query: filter === "all" ? {} : { agent: filter },
    },
    team.viewer,
  );
  const statsQuery = useGetGuidanceRuleStats(
    { param: { workspaceId } },
    team.viewer,
  );
  const mut = useGuidanceMutations(workspaceId);
  const moveRule = useGuidanceReorder(workspaceId, mut.reorderRules);
  const dlg = useGuidanceDialogs(mut);

  const activeQuery = filter === "all" ? allQuery : filteredQuery;
  const items = activeQuery.data?.items ?? [];
  const allRules = allQuery.data?.items ?? [];
  const statsById = new Map(
    (statsQuery.data?.items ?? []).map((item) => [
      item.ruleId,
      item.appliedCount,
    ]),
  );

  return (
    <SettingsSection
      title={t("ai-studio.guardrails.guidance.title")}
      description={t("ai-studio.guardrails.guidance.description")}
      action={
        canManage ? (
          <Button type="button" size="sm" onClick={() => dlg.openEditor(null)}>
            <Plus className="size-3.5" aria-hidden="true" />
            {t("ai-studio.guardrails.guidance.new")}
          </Button>
        ) : undefined
      }
    >
      <GuidanceFilterToggle filter={filter} onChange={setFilter} />
      <TeamStateView
        loading={activeQuery.isPending}
        problem={activeQuery.error}
        onRetry={() => void activeQuery.refetch()}
      >
        <SettingsCard>
          {items.length === 0 ? (
            <SettingsEmpty
              icon={<ScrollText aria-hidden="true" />}
              title={t("ai-studio.guardrails.guidance.emptyTitle")}
              description={t("ai-studio.guardrails.guidance.emptyDescription")}
            />
          ) : (
            items.map((rule, index) => (
              <GuidanceRuleRow
                key={rule.id}
                rule={rule}
                appliedCount={statsById.get(rule.id) ?? 0}
                canManage={canManage}
                canMoveUp={index > 0}
                canMoveDown={index < items.length - 1}
                reordering={mut.reorderRules.isPending}
                onMove={(id, dir) => void moveRule(allRules, items, id, dir)}
                onToggle={mut.toggleRule}
                onEdit={dlg.openEditor}
                onDelete={dlg.setToDelete}
              />
            ))
          )}
        </SettingsCard>
      </TeamStateView>
      <GuidanceRuleDialog
        open={dlg.dialogOpen}
        rule={dlg.editing}
        saving={mut.saving}
        errorMessage={dlg.formError}
        onOpenChange={dlg.setDialogOpen}
        onSubmit={dlg.handleSave}
      />
      <ConfirmDialog
        open={Boolean(dlg.toDelete)}
        onOpenChange={(open) => !open && dlg.setToDelete(null)}
        title={t("ai-studio.guardrails.guidance.deleteTitle")}
        description={
          dlg.toDelete
            ? t("ai-studio.guardrails.guidance.deleteDescription", {
                name: dlg.toDelete.name,
              })
            : undefined
        }
        confirmLabel={t("ai-studio.common.delete")}
        pendingLabel={t("ai-studio.common.deleting")}
        pending={mut.deleting}
        onConfirm={() => void dlg.handleDelete()}
      />
    </SettingsSection>
  );
}
