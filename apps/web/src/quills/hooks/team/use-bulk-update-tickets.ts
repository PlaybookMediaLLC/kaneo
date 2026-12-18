import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  bulkUpdateTickets,
  type BulkUpdateTicketsRequest,
  type BulkUpdateTicketsResponse,
} from "../../api/team/bulk-update-tickets";
export function useBulkUpdateTickets(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    BulkUpdateTicketsResponse,
    PortalProblem,
    BulkUpdateTicketsRequest
  >({
    mutationFn: (input) => bulkUpdateTickets(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getTicket",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listTickets",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getTeamCounts",
          ),
        }),
      ]);
    },
  });
}
