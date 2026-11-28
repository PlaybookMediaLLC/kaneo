import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  confirmMyConversationResolution,
  type ConfirmMyConversationResolutionRequest,
  type ConfirmMyConversationResolutionResponse,
} from "../../api/support/confirm-my-conversation-resolution";
export function useConfirmMyConversationResolution(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ConfirmMyConversationResolutionResponse,
    PortalProblem,
    ConfirmMyConversationResolutionRequest
  >({
    mutationFn: (input) => confirmMyConversationResolution(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspace,
            viewer,
            "support",
            "getMyConversation",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspace,
            viewer,
            "support",
            "listMyConversationMessages",
          ),
        }),
      ]);
    },
  });
}
