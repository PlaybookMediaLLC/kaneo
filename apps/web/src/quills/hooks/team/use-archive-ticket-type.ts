import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  archiveTicketType,
  type ArchiveTicketTypeRequest,
  type ArchiveTicketTypeResponse,
} from "../../api/team/archive-ticket-type";
export function useArchiveTicketType(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ArchiveTicketTypeResponse,
    PortalProblem,
    ArchiveTicketTypeRequest
  >({
    mutationFn: (input) => archiveTicketType(input),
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
