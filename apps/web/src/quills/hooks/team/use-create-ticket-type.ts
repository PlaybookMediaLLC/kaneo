import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createTicketType,
  type CreateTicketTypeRequest,
  type CreateTicketTypeResponse,
} from "../../api/team/create-ticket-type";
export function useCreateTicketType(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateTicketTypeResponse,
    PortalProblem,
    CreateTicketTypeRequest
  >({
    mutationFn: (input) => createTicketType(input),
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
