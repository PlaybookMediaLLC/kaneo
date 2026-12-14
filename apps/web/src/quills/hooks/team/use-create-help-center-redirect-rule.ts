import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createHelpCenterRedirectRule,
  type CreateHelpCenterRedirectRuleRequest,
  type CreateHelpCenterRedirectRuleResponse,
} from "../../api/team/create-help-center-redirect-rule";
export function useCreateHelpCenterRedirectRule(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateHelpCenterRedirectRuleResponse,
    PortalProblem,
    CreateHelpCenterRedirectRuleRequest
  >({
    mutationFn: (input) => createHelpCenterRedirectRule(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listHelpCenterRedirectRules",
        ),
      });
    },
  });
}
