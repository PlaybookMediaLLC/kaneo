import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  starConversation,
  type StarConversationRequest,
  type StarConversationResponse,
} from "../../api/team/star-conversation";
export function useStarConversation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    StarConversationResponse,
    PortalProblem,
    StarConversationRequest
  >({
    mutationFn: (input) => starConversation(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getConversation",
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
      ]);
    },
  });
}
