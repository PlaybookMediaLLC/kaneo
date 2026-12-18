import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createOperatorProposal,
  type CreateOperatorProposalRequest,
  type CreateOperatorProposalResponse,
} from "../../api/team/create-operator-proposal";
export function useCreateOperatorProposal(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateOperatorProposalResponse,
    PortalProblem,
    CreateOperatorProposalRequest
  >({
    mutationFn: (input) => createOperatorProposal(input),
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
