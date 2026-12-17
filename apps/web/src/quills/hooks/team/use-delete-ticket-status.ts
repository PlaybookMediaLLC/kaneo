import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteTicketStatus,
  type DeleteTicketStatusRequest,
  type DeleteTicketStatusResponse,
} from "../../api/team/delete-ticket-status";
export function useDeleteTicketStatus(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteTicketStatusResponse,
    PortalProblem,
    DeleteTicketStatusRequest
  >({
    mutationFn: (input) => deleteTicketStatus(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listTicketStatuses",
        ),
      });
    },
  });
}
