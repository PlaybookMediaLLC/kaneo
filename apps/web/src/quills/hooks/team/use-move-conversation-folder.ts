import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  moveConversationFolder,
  type MoveConversationFolderRequest,
  type MoveConversationFolderResponse,
} from "../../api/team/move-conversation-folder";
export function useMoveConversationFolder(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    MoveConversationFolderResponse,
    PortalProblem,
    MoveConversationFolderRequest
  >({
    mutationFn: (input) => moveConversationFolder(input),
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
