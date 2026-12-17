import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createTicketStatus,
  type CreateTicketStatusRequest,
  type CreateTicketStatusResponse,
} from "../../api/team/create-ticket-status";
export function useCreateTicketStatus(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateTicketStatusResponse,
    PortalProblem,
    CreateTicketStatusRequest
  >({
    mutationFn: (input) => createTicketStatus(input),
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
