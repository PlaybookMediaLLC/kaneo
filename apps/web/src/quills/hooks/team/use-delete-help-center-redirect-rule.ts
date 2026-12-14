import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteHelpCenterRedirectRule,
  type DeleteHelpCenterRedirectRuleRequest,
  type DeleteHelpCenterRedirectRuleResponse,
} from "../../api/team/delete-help-center-redirect-rule";
export function useDeleteHelpCenterRedirectRule(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteHelpCenterRedirectRuleResponse,
    PortalProblem,
    DeleteHelpCenterRedirectRuleRequest
  >({
    mutationFn: (input) => deleteHelpCenterRedirectRule(input),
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
