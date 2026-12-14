import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  rejectOperatorProposal,
  type RejectOperatorProposalRequest,
  type RejectOperatorProposalResponse,
} from "../../api/team/reject-operator-proposal";
export function useRejectOperatorProposal(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RejectOperatorProposalResponse,
    PortalProblem,
    RejectOperatorProposalRequest
  >({
    mutationFn: (input) => rejectOperatorProposal(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listOperatorProposals",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getOperatorOverview",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getOperatorThread",
          ),
        }),
      ]);
    },
  });
}
