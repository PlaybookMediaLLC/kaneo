import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reorderGuidanceRules,
  type ReorderGuidanceRulesRequest,
  type ReorderGuidanceRulesResponse,
} from "../../api/team/reorder-guidance-rules";
export function useReorderGuidanceRules(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReorderGuidanceRulesResponse,
    PortalProblem,
    ReorderGuidanceRulesRequest
  >({
    mutationFn: (input) => reorderGuidanceRules(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listGuidanceRules",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getGuidanceRuleStats",
          ),
        }),
      ]);
    },
  });
}
