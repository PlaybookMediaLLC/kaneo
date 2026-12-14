import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createGuidanceRule,
  type CreateGuidanceRuleRequest,
  type CreateGuidanceRuleResponse,
} from "../../api/team/create-guidance-rule";
export function useCreateGuidanceRule(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateGuidanceRuleResponse,
    PortalProblem,
    CreateGuidanceRuleRequest
  >({
    mutationFn: (input) => createGuidanceRule(input),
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
