import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  applyOperatorProposal,
  type ApplyOperatorProposalRequest,
  type ApplyOperatorProposalResponse,
} from "../../api/team/apply-operator-proposal";
export function useApplyOperatorProposal(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ApplyOperatorProposalResponse,
    PortalProblem,
    ApplyOperatorProposalRequest
  >({
    mutationFn: (input) => applyOperatorProposal(input),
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
