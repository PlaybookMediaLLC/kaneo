import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteQaScorecard,
  type DeleteQaScorecardRequest,
  type DeleteQaScorecardResponse,
} from "../../api/team/delete-qa-scorecard";
export function useDeleteQaScorecard(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteQaScorecardResponse,
    PortalProblem,
    DeleteQaScorecardRequest
  >({
    mutationFn: (input) => deleteQaScorecard(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listQaScorecards",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listQaEvaluations",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getQaMetrics",
          ),
        }),
      ]);
    },
  });
}
