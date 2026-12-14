import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  listEvalRunsQuery,
  runEval,
  type ListEvalRunsRequest,
  type RunEvalRequest,
  type RunEvalResponse,
} from "../../api/team/eval-runs";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListEvalRuns(input: ListEvalRunsRequest, viewer: Viewer) {
  return useQuery({
    ...listEvalRunsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useRunEval(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<RunEvalResponse, PortalProblem, RunEvalRequest>({
    mutationFn: (input) => runEval(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listEvalRuns",
        ),
      });
    },
  });
}
