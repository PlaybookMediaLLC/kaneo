import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reprocessConversationMessage,
  type ReprocessConversationMessageRequest,
  type ReprocessConversationMessageResponse,
} from "../../api/team/reprocess-conversation-message";
export function useReprocessConversationMessage(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReprocessConversationMessageResponse,
    PortalProblem,
    ReprocessConversationMessageRequest
  >({
    mutationFn: (input) => reprocessConversationMessage(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listConversationMessages",
        ),
      });
    },
  });
}
