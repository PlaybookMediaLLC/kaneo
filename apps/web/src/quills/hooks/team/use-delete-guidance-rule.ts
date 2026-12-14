import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteGuidanceRule,
  type DeleteGuidanceRuleRequest,
  type DeleteGuidanceRuleResponse,
} from "../../api/team/delete-guidance-rule";
export function useDeleteGuidanceRule(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteGuidanceRuleResponse,
    PortalProblem,
    DeleteGuidanceRuleRequest
  >({
    mutationFn: (input) => deleteGuidanceRule(input),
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
