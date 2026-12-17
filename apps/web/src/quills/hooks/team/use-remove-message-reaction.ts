import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  removeMessageReaction,
  type RemoveMessageReactionRequest,
  type RemoveMessageReactionResponse,
} from "../../api/team/remove-message-reaction";
export function useRemoveMessageReaction(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RemoveMessageReactionResponse,
    PortalProblem,
    RemoveMessageReactionRequest
  >({
    mutationFn: (input) => removeMessageReaction(input),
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
