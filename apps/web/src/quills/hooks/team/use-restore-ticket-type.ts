import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  restoreTicketType,
  type RestoreTicketTypeRequest,
  type RestoreTicketTypeResponse,
} from "../../api/team/restore-ticket-type";
export function useRestoreTicketType(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RestoreTicketTypeResponse,
    PortalProblem,
    RestoreTicketTypeRequest
  >({
    mutationFn: (input) => restoreTicketType(input),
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
