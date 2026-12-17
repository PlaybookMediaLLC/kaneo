import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reorderTicketStatuses,
  type ReorderTicketStatusesRequest,
  type ReorderTicketStatusesResponse,
} from "../../api/team/reorder-ticket-statuses";
export function useReorderTicketStatuses(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReorderTicketStatusesResponse,
    PortalProblem,
    ReorderTicketStatusesRequest
  >({
    mutationFn: (input) => reorderTicketStatuses(input),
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
