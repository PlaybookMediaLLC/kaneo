import { Pencil, Plus, ShieldBan, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { DeclineTopicItem } from "../../../api/team/decline-topics";
import type { PortalProblem } from "../../../core/types";
import {
  useCreateDeclineTopic,
  useDeleteDeclineTopic,
  useListDeclineTopics,
  useUpdateDeclineTopic,
} from "../../../hooks/team/use-decline-topics";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Badge,
  Button,
  ConfirmDialog,
  RowActionsMenu,
  SettingsCard,
  SettingsEmpty,
  SettingsRow,
  SettingsSection,
  StatusBadge,
  Switch,
  toast,
} from "../../../ui/upstream";
import {
  DeclineTopicDialog,
  type DeclineTopicFormValues,
} from "./decline-topic-dialog";

function DeclineTopicRow({
  topic,
  canManage,
  updating,
  onToggle,
  onEdit,
  onDelete,
}: {
  topic: DeclineTopicItem;
  canManage: boolean;
  updating: boolean;
  onToggle: (topic: DeclineTopicItem, enabled: boolean) => void;
  onEdit: (topic: DeclineTopicItem) => void;
  onDelete: (topic: DeclineTopicItem) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <SettingsRow
      title={topic.label}
      description={
        topic.examples.length > 0
          ? `${topic.slug} · ${topic.examples.join(", ")}`
          : topic.slug
      }
      badge={
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge
            tone={topic.policy === "always_handoff" ? "warning" : "neutral"}
          >
            {t(`ai-studio.guardrails.decline.policies.${topic.policy}`)}
          </StatusBadge>
          {topic.isDefault ? (
            <Badge variant="outline">
              {t("ai-studio.guardrails.decline.defaultBadge")}
            </Badge>
          ) : null}
        </div>
      }
    >
      <Switch
        aria-label={topic.label}
        checked={topic.enabled}
        disabled={!canManage || updating}
        onCheckedChange={(enabled) => onToggle(topic, enabled)}
      />
      {canManage ? (
        <RowActionsMenu
          label={t("ai-studio.common.actions")}
          actions={[
            {
              id: "edit",
              label: t("ai-studio.common.edit"),
              icon: Pencil,
              onSelect: () => onEdit(topic),
            },
            {
              id: "delete",
              label: t("ai-studio.common.delete"),
              icon: Trash2,
              destructive: true,
              onSelect: () => onDelete(topic),
            },
          ]}
        />
      ) : null}
    </SettingsRow>
  );
}

function useDeclineTopicMutations(workspaceId: string) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const createTopic = useCreateDeclineTopic(team.viewer);
  const updateTopic = useUpdateDeclineTopic(team.viewer);
  const deleteTopic = useDeleteDeclineTopic(team.viewer);

  const saveTopic = async (
    editing: DeclineTopicItem | null,
    values: DeclineTopicFormValues,
  ) => {
    if (editing) {
      await updateTopic.mutateAsync({
        param: { workspaceId, topicId: editing.id },
        json: {
          label: values.label,
          policy: values.policy,
          examples: values.examples,
          enabled: values.enabled,
        },
      });
      toast.success(t("ai-studio.guardrails.decline.updated"));
      return;
    }
    await createTopic.mutateAsync({ param: { workspaceId }, json: values });
    toast.success(t("ai-studio.guardrails.decline.created"));
  };

  const toggleTopic = (topic: DeclineTopicItem, enabled: boolean) => {
    void updateTopic
      .mutateAsync({
        param: { workspaceId, topicId: topic.id },
        json: { enabled },
      })
      .catch(() => toast.error(t("ai-studio.common.saveFailed")));
  };

  const removeTopic = async (topicId: string) => {
    await deleteTopic.mutateAsync({ param: { workspaceId, topicId } });
    toast.success(t("ai-studio.guardrails.decline.deleted"));
  };

  return {
    updating: updateTopic.isPending,
    saving: createTopic.isPending || updateTopic.isPending,
    deleting: deleteTopic.isPending,
    saveTopic,
    toggleTopic,
    removeTopic,
  };
}

function useDeclineTopicsState(workspaceId: string) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const topicsQuery = useListDeclineTopics(
    { param: { workspaceId } },
    team.viewer,
  );
  const mut = useDeclineTopicMutations(workspaceId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DeclineTopicItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<DeclineTopicItem | null>(null);

  const openEditor = (topic: DeclineTopicItem | null) => {
    setEditing(topic);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (values: DeclineTopicFormValues) => {
    setFormError(null);
    try {
      await mut.saveTopic(editing, values);
      setDialogOpen(false);
    } catch (error) {
      const kind = (error as Partial<PortalProblem> | null)?.kind;
      setFormError(
        kind === "conflict"
          ? t("ai-studio.guardrails.decline.slugConflict")
          : t("ai-studio.common.saveFailed"),
      );
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await mut.removeTopic(toDelete.id);
      setToDelete(null);
    } catch {
      toast.error(t("ai-studio.common.deleteFailed"));
    }
  };

  return {
    canManage: team.permissions.manageSettings,
    topicsQuery,
    mut,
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

export function DeclineTopicsSection({ workspaceId }: { workspaceId: string }) {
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
        problem={state.topicsQuery.error}
        onRetry={() => void state.topicsQuery.refetch()}
      >
        <SettingsCard>
          {items.length === 0 ? (
            <SettingsEmpty
              icon={<ShieldBan aria-hidden="true" />}
              title={t("ai-studio.guardrails.decline.emptyTitle")}
              description={t("ai-studio.guardrails.decline.emptyDescription")}
            />
          ) : (
            items.map((topic) => (
              <DeclineTopicRow
                key={topic.id}
                topic={topic}
                canManage={state.canManage}
                updating={state.mut.updating}
                onToggle={state.mut.toggleTopic}
                onEdit={state.openEditor}
                onDelete={state.setToDelete}
              />
            ))
          )}
        </SettingsCard>
      </TeamStateView>
      <DeclineTopicDialog
        open={state.dialogOpen}
        topic={state.editing}
        saving={state.mut.saving}
        errorMessage={state.formError}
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
        pending={state.mut.deleting}
        onConfirm={() => void state.handleDelete()}
      />
    </SettingsSection>
  );
}
