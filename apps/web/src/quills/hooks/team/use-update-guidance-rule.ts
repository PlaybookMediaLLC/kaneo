import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateGuidanceRule,
  type UpdateGuidanceRuleRequest,
  type UpdateGuidanceRuleResponse,
} from "../../api/team/update-guidance-rule";
export function useUpdateGuidanceRule(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateGuidanceRuleResponse,
    PortalProblem,
    UpdateGuidanceRuleRequest
  >({
    mutationFn: (input) => updateGuidanceRule(input),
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
