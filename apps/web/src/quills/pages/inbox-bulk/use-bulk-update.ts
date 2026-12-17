import { useBulkDeleteConversations } from "../../hooks/team/use-bulk-delete-conversations";
import { useBulkUpdateConversations } from "../../hooks/team/use-bulk-update-conversations";
import { useBulkUpdateTickets } from "../../hooks/team/use-bulk-update-tickets";
import { useTeamRuntime } from "../../team/runtime";
import type { BulkAction, ListKind } from "./bulk-types";
import type { BulkUpdateTicketsRequest } from "../../api/team/bulk-update-tickets";

function ticketAction(
  action: BulkAction,
): BulkUpdateTicketsRequest["json"]["action"] {
  switch (action.type) {
    case "assign":
      return { type: "assign", assignTo: action.assigneePrincipalId };
    case "assign_team":
    case "priority":
    case "set_status":
      return action;
    default:
      throw new Error("Unsupported ticket action");
  }
}

export function useBulkUpdate(kind: ListKind) {
  const { viewer, workspaceId, permissions } = useTeamRuntime();
  const conversations = useBulkUpdateConversations(viewer);
  const remove = useBulkDeleteConversations(viewer);
  const tickets = useBulkUpdateTickets(viewer);
  const canDelete =
    kind === "spam" && permissions.delete && permissions.manageSettings;
  const pending =
    conversations.isPending || remove.isPending || tickets.isPending;
  async function update(ids: string[], action: BulkAction) {
    const param = { workspaceId };
    if (action.type === "delete") {
      if (!canDelete) throw new Error("Cannot delete conversations");
      await remove.mutateAsync({ param, json: { conversationIds: ids } });
      return [];
    }
    if (!permissions.update) throw new Error("Cannot update selection");
    if (kind === "tickets") {
      await tickets.mutateAsync({
        param,
        json: { ticketIds: ids, action: ticketAction(action) },
      });
      return [];
    }
    if (action.type === "set_status")
      throw new Error("Unsupported conversation action");
    const result = await conversations.mutateAsync({
      param,
      json: { conversationIds: ids, action, allowPartial: true },
    });
    return result.failures ?? [];
  }
  return { canDelete, pending, update };
}
