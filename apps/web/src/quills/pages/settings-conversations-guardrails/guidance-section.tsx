import { Plus, ScrollText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TeamStateView } from "../../team/team-state-view";
import {
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsEmpty,
  SettingsSection,
} from "../../ui/upstream";
import { useGuidanceSectionState } from "./use-guidance-section-state";
import { GuidanceFilterToggle } from "./parts/guidance-filter-toggle";
import { GuidanceRuleDialog } from "./parts/guidance-rule-dialog";
import { GuidanceRuleRow } from "./parts/guidance-rule-row";

export interface GuidanceSectionProps {
  workspaceId: string;
}

export function GuidanceSection({ workspaceId }: GuidanceSectionProps) {
  const { t } = useTranslation("quills");
  const state = useGuidanceSectionState(workspaceId);

  return (
    <SettingsSection
      title={t("ai-studio.guardrails.guidance.title")}
      description={t("ai-studio.guardrails.guidance.description")}
      action={
        state.canManage ? (
          <Button
            type="button"
            size="sm"
            onClick={() => state.openEditor(null)}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("ai-studio.guardrails.guidance.new")}
          </Button>
        ) : undefined
      }
    >
      <GuidanceFilterToggle filter={state.filter} onChange={state.setFilter} />
      <TeamStateView
        loading={state.activeQuery.isPending}
        empty={state.items.length === 0}
        problem={state.activeQuery.error}
        onRetry={() => void state.activeQuery.refetch()}
        emptyState={
          <SettingsCard>
            <div role="status">
              <SettingsEmpty
                icon={<ScrollText aria-hidden="true" />}
                title={t("ai-studio.guardrails.guidance.emptyTitle")}
                description={t(
                  "ai-studio.guardrails.guidance.emptyDescription",
                )}
              />
            </div>
          </SettingsCard>
        }
      >
        <SettingsCard>
          {state.items.map((rule, index) => (
            <div
              key={rule.id}
              draggable={state.canManage && !state.reordering}
              onDragStart={(e) =>
                e.dataTransfer.setData("application/x-guidance-rule", rule.id)
              }
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const source = e.dataTransfer.getData(
                  "application/x-guidance-rule",
                );
                if (source && state.canManage && !state.reordering)
                  void state.moveRule(source, index);
              }}
            >
              <GuidanceRuleRow
                rule={rule}
                appliedCount={state.statsById.get(rule.id) ?? 0}
                canManage={state.canManage}
                canMoveUp={index > 0}
                canMoveDown={index < state.items.length - 1}
                reordering={state.reordering}
                onMove={(id, dir) => void state.moveRule(id, dir)}
                onToggle={state.toggleRule}
                onEdit={state.openEditor}
                onDelete={state.setToDelete}
              />
            </div>
          ))}
        </SettingsCard>
      </TeamStateView>
      <GuidanceRuleDialog
        open={state.dialogOpen}
        rule={state.editing}
        onOpenChange={state.setDialogOpen}
        onSubmit={state.handleSave}
      />
      <ConfirmDialog
        open={Boolean(state.toDelete)}
        onOpenChange={(open) => !open && state.setToDelete(null)}
        title={t("ai-studio.guardrails.guidance.deleteTitle")}
        description={
          state.toDelete
            ? t("ai-studio.guardrails.guidance.deleteDescription", {
                name: state.toDelete.name,
              })
            : undefined
        }
        confirmLabel={t("ai-studio.common.delete")}
        pendingLabel={t("ai-studio.common.deleting")}
        pending={state.deleting}
        onConfirm={() => void state.handleDelete()}
      />
    </SettingsSection>
  );
}
