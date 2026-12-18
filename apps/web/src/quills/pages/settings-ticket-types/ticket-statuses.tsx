import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StatusList } from "./status-list";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { Button, ConfirmDialog } from "../../ui/upstream";
import { useListTicketStatuses } from "../../hooks/team/use-list-ticket-statuses";
import { useReorderTicketStatuses } from "../../hooks/team/use-reorder-ticket-statuses";
import { useDeleteTicketStatus } from "../../hooks/team/use-delete-ticket-status";
import { StatusEditor } from "./status-editor";
import { moveRow, type TicketStatus } from "./ticket-form";
export function TicketStatuses() {
  const { t } = useTranslation("quills");
  const { viewer, workspaceId } = useTeamRuntime();
  const param = { workspaceId };
  const list = useListTicketStatuses({ param }, viewer);
  const order = useReorderTicketStatuses(viewer);
  const remove = useDeleteTicketStatus(viewer);
  const [editing, edit] = useState<TicketStatus | "new" | null>(null);
  const [deleting, confirm] = useState<TicketStatus | null>(null);
  const items = list.data?.items ?? [];
  const error = remove.error ?? order.error;
  const reset = () => {
    remove.reset();
    order.reset();
  };
  const busy = remove.isPending || order.isPending;
  const move = (index: number, delta: number) => {
    reset();
    order.mutate({
      param,
      json: {
        statusIds: moveRow(items, index, index + delta).map((item) => item.id),
      },
    });
  };
  if (editing)
    return (
      <StatusEditor
        item={editing === "new" ? undefined : editing}
        close={() => edit(null)}
      />
    );
  return (
    <TeamStateView
      problem={list.error}
      loading={list.isLoading}
      onRetry={() => void list.refetch()}
    >
      <div className="grid gap-4">
        <Button
          size="sm"
          className="justify-self-start"
          disabled={busy}
          onClick={() => edit("new")}
        >
          {t("ticketForms.addStatus")}
        </Button>
        {error && (
          <TeamStateView problem={error} onRetry={reset}>
            {null}
          </TeamStateView>
        )}
        <StatusList
          items={items}
          edit={edit}
          busy={busy}
          move={move}
          confirm={confirm}
        />{" "}
        <ConfirmDialog
          destructive
          open={Boolean(deleting)}
          onOpenChange={(open) => {
            if (!open) confirm(null);
          }}
          title={t("ticketForms.deleteTitle", { name: deleting?.name })}
          description={t("ticketForms.deleteDescription")}
          confirmLabel={t("ticketForms.delete")}
          pending={remove.isPending}
          onConfirm={() => {
            if (deleting) {
              reset();
              remove.mutate(
                { param: { workspaceId, statusId: deleting.id } },
                { onSettled: () => confirm(null) },
              );
            }
          }}
        />
      </div>
    </TeamStateView>
  );
}
