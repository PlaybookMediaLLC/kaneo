import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  shareConversation,
  type ShareConversationRequest,
  type ShareConversationResponse,
} from "../../api/team/share-conversation";
export function useShareConversation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ShareConversationResponse,
    PortalProblem,
    ShareConversationRequest
  >({
    mutationFn: (input) => shareConversation(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listConversationShares",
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
