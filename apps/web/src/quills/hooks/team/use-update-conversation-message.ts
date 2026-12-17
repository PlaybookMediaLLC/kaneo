import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateConversationMessage,
  type UpdateConversationMessageRequest,
  type UpdateConversationMessageResponse,
} from "../../api/team/update-conversation-message";
export function useUpdateConversationMessage(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateConversationMessageResponse,
    PortalProblem,
    UpdateConversationMessageRequest
  >({
    mutationFn: (input) => updateConversationMessage(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listConversationMessages",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listFlaggedMessages",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listConversations",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getConversation",
          ),
        }),
      ]);
    },
  });
}
