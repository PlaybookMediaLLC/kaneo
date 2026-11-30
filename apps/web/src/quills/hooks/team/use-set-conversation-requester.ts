import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setConversationRequester,
  type SetConversationRequesterRequest,
  type SetConversationRequesterResponse,
} from "../../api/team/set-conversation-requester";
export function useSetConversationRequester(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SetConversationRequesterResponse,
    PortalProblem,
    SetConversationRequesterRequest
  >({
    mutationFn: (input) => setConversationRequester(input),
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
