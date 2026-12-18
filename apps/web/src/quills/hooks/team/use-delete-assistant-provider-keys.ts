import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteAssistantProviderKeys,
  type DeleteAssistantProviderKeysRequest,
  type DeleteAssistantProviderKeysResponse,
} from "../../api/team/delete-assistant-provider-keys";
export function useDeleteAssistantProviderKeys(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteAssistantProviderKeysResponse,
    PortalProblem,
    DeleteAssistantProviderKeysRequest
  >({
    mutationFn: (input) => deleteAssistantProviderKeys(input),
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
