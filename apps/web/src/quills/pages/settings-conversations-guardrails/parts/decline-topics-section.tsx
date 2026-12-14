import { Plus, ShieldBan } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsEmpty,
  SettingsSection,
} from "../../../ui/upstream";
import { useDeclineTopicsState } from "../use-decline-topics-state";
import { DeclineTopicDialog } from "./decline-topic-dialog";
import { DeclineTopicRow } from "./decline-topic-row";

export interface DeclineTopicsSectionProps {
  workspaceId: string;
}

export function DeclineTopicsSection({
  workspaceId,
}: DeclineTopicsSectionProps) {
  const { t } = useTranslation("quills");
  const state = useDeclineTopicsState(workspaceId);
  const items = state.topicsQuery.data?.items ?? [];

  return (
    <SettingsSection
      title={t("ai-studio.guardrails.decline.title")}
      description={t("ai-studio.guardrails.decline.description")}
      action={
        state.canManage ? (
          <Button
            type="button"
            size="sm"
            onClick={() => state.openEditor(null)}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("ai-studio.guardrails.decline.new")}
          </Button>
        ) : undefined
      }
    >
      <TeamStateView
        loading={state.topicsQuery.isPending}
        empty={items.length === 0}
        problem={state.topicsQuery.error}
        onRetry={() => void state.topicsQuery.refetch()}
        emptyState={
          <SettingsCard>
            <div role="status">
              <SettingsEmpty
                icon={<ShieldBan aria-hidden="true" />}
                title={t("ai-studio.guardrails.decline.emptyTitle")}
                description={t("ai-studio.guardrails.decline.emptyDescription")}
              />
            </div>
          </SettingsCard>
        }
      >
        <SettingsCard>
          {items.map((topic) => (
            <DeclineTopicRow
              key={topic.id}
              topic={topic}
              canManage={state.canManage}
              updating={state.updating}
              onToggle={state.toggleTopic}
              onEdit={state.openEditor}
              onDelete={state.setToDelete}
            />
          ))}
        </SettingsCard>
      </TeamStateView>
      <DeclineTopicDialog
        open={state.dialogOpen}
        topic={state.editing}
        onOpenChange={state.setDialogOpen}
        onSubmit={state.handleSave}
      />
      <ConfirmDialog
        open={Boolean(state.toDelete)}
        onOpenChange={(open) => !open && state.setToDelete(null)}
        title={t("ai-studio.guardrails.decline.deleteTitle")}
        description={
          state.toDelete
            ? t("ai-studio.guardrails.decline.deleteDescription", {
                label: state.toDelete.label,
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
