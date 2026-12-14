import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createQaScorecard,
  type CreateQaScorecardRequest,
  type CreateQaScorecardResponse,
} from "../../api/team/create-qa-scorecard";
export function useCreateQaScorecard(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateQaScorecardResponse,
    PortalProblem,
    CreateQaScorecardRequest
  >({
    mutationFn: (input) => createQaScorecard(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listQaScorecards",
        ),
      });
    },
  });
}
