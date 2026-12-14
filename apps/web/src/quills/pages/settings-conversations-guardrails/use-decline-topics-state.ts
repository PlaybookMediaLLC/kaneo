import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useCreateAssistantDeclineTopic } from "../../hooks/team/use-create-assistant-decline-topic";
import { useDeleteAssistantDeclineTopic } from "../../hooks/team/use-delete-assistant-decline-topic";
import { useListAssistantDeclineTopics } from "../../hooks/team/use-list-assistant-decline-topics";
import { useUpdateAssistantDeclineTopic } from "../../hooks/team/use-update-assistant-decline-topic";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import type {
  DeclineTopicFormValues,
  DeclineTopicItem,
} from "./guardrails.type";

function toProblem(error: unknown): PortalProblem {
  if (typeof error === "object" && error !== null && "kind" in error) {
    return error as PortalProblem;
  }
  return { kind: "failed" };
}

function formatSaveError(
  error: unknown,
  t: (key: string) => string,
): PortalProblem {
  const problem = toProblem(error);
  if (problem.kind === "conflict") {
    return {
      kind: "invalid",
      issues: [
        {
          path: "slug",
          message: t("ai-studio.guardrails.decline.slugConflict"),
        },
      ],
    };
  }
  return problem;
}

function useDeclineTopicMutations(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const createTopic = useCreateAssistantDeclineTopic(viewer);
  const updateTopic = useUpdateAssistantDeclineTopic(viewer);
  const deleteTopic = useDeleteAssistantDeclineTopic(viewer);

  const save = async (
    editing: DeclineTopicItem | null,
    values: DeclineTopicFormValues,
  ): Promise<PortalProblem | void> => {
    try {
      if (editing) {
        const { label, policy, examples, enabled } = values;
        await updateTopic.mutateAsync({
          param: { workspaceId, topicId: editing.id },
          json: { label, policy, examples, enabled },
        });
        toast.success(t("ai-studio.guardrails.decline.updated"));
      } else {
        await createTopic.mutateAsync({ param: { workspaceId }, json: values });
        toast.success(t("ai-studio.guardrails.decline.created"));
      }
    } catch (error) {
      return formatSaveError(error, t);
    }
  };

  const toggle = (topic: DeclineTopicItem, enabled: boolean) => {
    void updateTopic
      .mutateAsync({
        param: { workspaceId, topicId: topic.id },
        json: { enabled },
      })
      .catch(() => toast.error(t("ai-studio.common.saveFailed")));
  };

  const remove = async (topicId: string): Promise<boolean> => {
    try {
      await deleteTopic.mutateAsync({ param: { workspaceId, topicId } });
      toast.success(t("ai-studio.guardrails.decline.deleted"));
      return true;
    } catch {
      toast.error(t("ai-studio.common.deleteFailed"));
      return false;
    }
  };

  return {
    updating: updateTopic.isPending,
    deleting: deleteTopic.isPending,
    save,
    toggle,
    remove,
  };
}

export function useDeclineTopicsState(workspaceId: string) {
  const team = useTeamRuntime();
  const topicsQuery = useListAssistantDeclineTopics(
    { param: { workspaceId } },
    team.viewer,
  );
  const mutations = useDeclineTopicMutations(workspaceId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DeclineTopicItem | null>(null);
  const [toDelete, setToDelete] = useState<DeclineTopicItem | null>(null);

  const openEditor = (topic: DeclineTopicItem | null) => {
    setEditing(topic);
    setDialogOpen(true);
  };

  const handleSave = async (
    values: DeclineTopicFormValues,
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
    topicsQuery,
    updating: mutations.updating,
    deleting: mutations.deleting,
    dialogOpen,
    setDialogOpen,
    editing,
    toDelete,
    setToDelete,
    openEditor,
    handleSave,
    toggleTopic: mutations.toggle,
    handleDelete,
  };
}
