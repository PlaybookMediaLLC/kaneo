import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateAssistantBudget,
  type UpdateAssistantBudgetRequest,
  type UpdateAssistantBudgetResponse,
} from "../../api/team/update-assistant-budget";
export function useUpdateAssistantBudget(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateAssistantBudgetResponse,
    PortalProblem,
    UpdateAssistantBudgetRequest
  >({
    mutationFn: (input) => updateAssistantBudget(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getAssistantBudget",
        ),
      });
    },
  });
}
