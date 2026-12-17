import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateTicketType,
  type UpdateTicketTypeRequest,
  type UpdateTicketTypeResponse,
} from "../../api/team/update-ticket-type";
export function useUpdateTicketType(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateTicketTypeResponse,
    PortalProblem,
    UpdateTicketTypeRequest
  >({
    mutationFn: (input) => updateTicketType(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listTicketTypes",
        ),
      });
    },
  });
}
