import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useApproveAssistantAction } from "../../hooks/team/use-approve-assistant-action";
import { useApproveAssistantDraft } from "../../hooks/team/use-approve-assistant-draft";
import { useDecideAssistantAction } from "../../hooks/team/use-decide-assistant-action";
import { useDismissAssistantDraft } from "../../hooks/team/use-dismiss-assistant-draft";
import { useListAssistantPendingActions } from "../../hooks/team/use-list-assistant-pending-actions";
import { useListConversationAssistantDrafts } from "../../hooks/team/use-list-conversation-assistant-drafts";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import { AiDraftCard } from "./parts/ai-draft-card";
import { PendingActionCard } from "./parts/pending-action-card";

export interface ConversationAiPendingPanelProps {
  workspaceId: string;
  conversationId: string;
}

function usePendingActionHandlers(workspaceId: string) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const approveAction = useApproveAssistantAction(team.viewer);
  const decideAction = useDecideAssistantAction(team.viewer);

  const reportError = (error: unknown) => {
    const kind = (error as Partial<PortalProblem> | null)?.kind;
    toast.error(
      kind === "conflict"
        ? t("ai-studio.pendingActions.conflictError")
        : t("ai-studio.pendingActions.actionFailed"),
    );
  };

  const handleApproveAction = async (actionId: string) => {
    setBusyActionId(actionId);
    try {
      await approveAction.mutateAsync({ param: { workspaceId, actionId } });
      toast.success(t("ai-studio.pendingActions.approved"));
    } catch (error) {
      reportError(error);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleRejectAction = async (actionId: string, reason?: string) => {
    setBusyActionId(actionId);
    try {
      await decideAction.mutateAsync({
        param: { workspaceId, actionId },
        json: { decision: "reject", ...(reason ? { reason } : {}) },
      });
      toast.success(t("ai-studio.pendingActions.rejected"));
    } catch (error) {
      reportError(error);
    } finally {
      setBusyActionId(null);
    }
  };

  return { busyActionId, handleApproveAction, handleRejectAction };
}

function useDraftHandlers(workspaceId: string) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [busyDraftId, setBusyDraftId] = useState<string | null>(null);
  const approveDraft = useApproveAssistantDraft(team.viewer);
  const dismissDraft = useDismissAssistantDraft(team.viewer);

  const handleApproveDraft = async (draftId: string, content: string) => {
    setBusyDraftId(draftId);
    try {
      await approveDraft.mutateAsync({
        param: { workspaceId, draftId },
        json: { content },
      });
      toast.success(t("ai-studio.pendingActions.draftApproved"));
    } catch {
      toast.error(t("ai-studio.pendingActions.draftFailed"));
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleDismissDraft = async (draftId: string) => {
    setBusyDraftId(draftId);
    try {
      await dismissDraft.mutateAsync({ param: { workspaceId, draftId } });
      toast.success(t("ai-studio.pendingActions.draftDismissed"));
    } catch {
      toast.error(t("ai-studio.pendingActions.draftFailed"));
    } finally {
      setBusyDraftId(null);
    }
  };

  return {
    busyDraftId,
    approving: approveDraft.isPending,
    dismissing: dismissDraft.isPending,
    handleApproveDraft,
    handleDismissDraft,
  };
}

/** Inline panel for a conversation showing pending AI actions and pending AI draft replies. */
export function ConversationAiPendingPanel({
  workspaceId,
  conversationId,
}: ConversationAiPendingPanelProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canDecide = team.permissions.update;
  const actionsQuery = useListAssistantPendingActions(
    { param: { workspaceId }, query: { conversationId, status: "proposed" } },
    team.viewer,
  );
  const draftsQuery = useListConversationAssistantDrafts(
    { param: { workspaceId, conversationId } },
    team.viewer,
  );
  const actionHandlers = usePendingActionHandlers(workspaceId);
  const draftHandlers = useDraftHandlers(workspaceId);

  const pendingActions = actionsQuery.data?.items ?? [];
  const pendingDrafts = (draftsQuery.data?.items ?? []).filter(
    (item) => item.status === "pending",
  );
  if (pendingActions.length === 0 && pendingDrafts.length === 0) return null;

  return (
    <section
      aria-label={t("ai-studio.pendingActions.panelTitle")}
      className="space-y-3"
    >
      {pendingDrafts.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {t("ai-studio.pendingActions.draftsGroup", {
              count: pendingDrafts.length,
            })}
          </p>
          {pendingDrafts.map((draft) => (
            <AiDraftCard
              key={draft.id}
              draft={draft}
              canDecide={canDecide}
              approving={
                draftHandlers.busyDraftId === draft.id &&
                draftHandlers.approving
              }
              dismissing={
                draftHandlers.busyDraftId === draft.id &&
                draftHandlers.dismissing
              }
              onApprove={draftHandlers.handleApproveDraft}
              onDismiss={draftHandlers.handleDismissDraft}
            />
          ))}
        </div>
      ) : null}
      {pendingActions.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {t("ai-studio.pendingActions.pendingActionsGroup", {
              count: pendingActions.length,
            })}
          </p>
          {pendingActions.map((action) => (
            <PendingActionCard
              key={action.id}
              workspaceId={workspaceId}
              action={action}
              canDecide={canDecide}
              showConversationLink={false}
              deciding={actionHandlers.busyActionId === action.id}
              onApprove={actionHandlers.handleApproveAction}
              onReject={actionHandlers.handleRejectAction}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
