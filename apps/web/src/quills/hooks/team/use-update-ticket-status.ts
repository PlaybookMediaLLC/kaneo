import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateTicketStatus,
  type UpdateTicketStatusRequest,
  type UpdateTicketStatusResponse,
} from "../../api/team/update-ticket-status";
export function useUpdateTicketStatus(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateTicketStatusResponse,
    PortalProblem,
    UpdateTicketStatusRequest
  >({
    mutationFn: (input) => updateTicketStatus(input),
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
