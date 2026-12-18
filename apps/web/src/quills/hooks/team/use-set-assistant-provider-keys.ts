import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setAssistantProviderKeys,
  type SetAssistantProviderKeysRequest,
  type SetAssistantProviderKeysResponse,
} from "../../api/team/set-assistant-provider-keys";
export function useSetAssistantProviderKeys(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SetAssistantProviderKeysResponse,
    PortalProblem,
    SetAssistantProviderKeysRequest
  >({
    mutationFn: (input) => setAssistantProviderKeys(input),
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
