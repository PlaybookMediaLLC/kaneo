import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useApproveAssistantAction } from "../../hooks/team/use-approve-assistant-action";
import { useDecideAssistantAction } from "../../hooks/team/use-decide-assistant-action";
import { useListAssistantPendingActions } from "../../hooks/team/use-list-assistant-pending-actions";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { EmptyState } from "../../ui/empty-state";
import { ListHeader } from "../../ui/inbox/list-header";
import { PageFrame } from "../../ui/page-frame";
import { MenuRadioGroup, MenuRadioItem, toast } from "../../ui/upstream";
import { PendingActionCard } from "./parts/pending-action-card";
import type { PendingActionStatus } from "./pending-action.type";

export interface TeamPendingActionsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

type StatusFilter = "all" | PendingActionStatus;

const STATUS_FILTER_KEY: Record<StatusFilter, string> = {
  all: "ai-studio.pendingActions.statuses.all",
  proposed: "ai-studio.pendingActions.statuses.proposed",
  approved: "ai-studio.pendingActions.statuses.approved",
  executed: "ai-studio.pendingActions.statuses.executed",
  rejected: "ai-studio.pendingActions.statuses.rejected",
  expired: "ai-studio.pendingActions.statuses.expired",
  failed: "ai-studio.pendingActions.statuses.failed",
};

const STATUS_FILTERS: readonly StatusFilter[] = [
  "proposed",
  "all",
  "approved",
  "executed",
  "rejected",
  "expired",
  "failed",
];

export function TeamPendingActionsPage({
  workspaceId,
}: TeamPendingActionsPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canDecide = team.permissions.update;
  const [status, setStatus] = useState<StatusFilter>("proposed");
  const [busyId, setBusyId] = useState<string | null>(null);

  const listQuery = useListAssistantPendingActions(
    {
      param: { workspaceId },
      query: status === "all" ? {} : { status },
    },
    team.viewer,
  );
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

  const handleApprove = async (actionId: string) => {
    setBusyId(actionId);
    try {
      await approveAction.mutateAsync({ param: { workspaceId, actionId } });
      toast.success(t("ai-studio.pendingActions.approved"));
    } catch (error) {
      reportError(error);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (actionId: string, reason?: string) => {
    setBusyId(actionId);
    try {
      await decideAction.mutateAsync({
        param: { workspaceId, actionId },
        json: { decision: "reject", ...(reason ? { reason } : {}) },
      });
      toast.success(t("ai-studio.pendingActions.rejected"));
    } catch (error) {
      reportError(error);
    } finally {
      setBusyId(null);
    }
  };

  const items = listQuery.data?.items ?? [];

  return (
    <PageFrame
      titleKey="ai-studio.pendingActions.title"
      variant="app"
      landmark={false}
    >
      <ListHeader
        title={t("ai-studio.pendingActions.title")}
        filters={
          <MenuRadioGroup
            aria-label={t("ai-studio.pendingActions.filterLabel")}
            value={status}
            onValueChange={(value) => setStatus(value as StatusFilter)}
          >
            {STATUS_FILTERS.map((item) => (
              <MenuRadioItem key={item} value={item}>
                {t(STATUS_FILTER_KEY[item])}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        }
      />
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-6 pb-8">
        <p className="text-xs text-muted-foreground">
          {t("ai-studio.pendingActions.description")}
        </p>
        <TeamStateView
          loading={listQuery.isPending}
          problem={listQuery.error}
          onRetry={() => void listQuery.refetch()}
        >
          {items.length === 0 ? (
            <EmptyState
              title={t("ai-studio.pendingActions.emptyTitle")}
              description={t("ai-studio.pendingActions.emptyDescription")}
            />
          ) : (
            <div className="space-y-3">
              {items.map((action) => (
                <PendingActionCard
                  key={action.id}
                  workspaceId={workspaceId}
                  action={action}
                  canDecide={canDecide}
                  deciding={busyId === action.id}
                  onApprove={handleApprove}
                  onReject={handleReject}
                />
              ))}
            </div>
          )}
        </TeamStateView>
      </div>
    </PageFrame>
  );
}
