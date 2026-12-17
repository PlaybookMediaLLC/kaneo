import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setTicketStageLabels,
  type SetTicketStageLabelsRequest,
  type SetTicketStageLabelsResponse,
} from "../../api/team/set-ticket-stage-labels";
export function useSetTicketStageLabels(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SetTicketStageLabelsResponse,
    PortalProblem,
    SetTicketStageLabelsRequest
  >({
    mutationFn: (input) => setTicketStageLabels(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getTicketStageLabels",
        ),
      });
    },
  });
}
