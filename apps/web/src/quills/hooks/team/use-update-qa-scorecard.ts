import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateQaScorecard,
  type UpdateQaScorecardRequest,
  type UpdateQaScorecardResponse,
} from "../../api/team/update-qa-scorecard";
export function useUpdateQaScorecard(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateQaScorecardResponse,
    PortalProblem,
    UpdateQaScorecardRequest
  >({
    mutationFn: (input) => updateQaScorecard(input),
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
