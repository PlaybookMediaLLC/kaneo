import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setMessageReaction,
  type SetMessageReactionRequest,
  type SetMessageReactionResponse,
} from "../../api/team/set-message-reaction";
export function useSetMessageReaction(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SetMessageReactionResponse,
    PortalProblem,
    SetMessageReactionRequest
  >({
    mutationFn: (input) => setMessageReaction(input),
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
