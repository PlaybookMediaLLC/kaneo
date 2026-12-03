import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  revokeConversationShare,
  type RevokeConversationShareRequest,
  type RevokeConversationShareResponse,
} from "../../api/team/revoke-conversation-share";
export function useRevokeConversationShare(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RevokeConversationShareResponse,
    PortalProblem,
    RevokeConversationShareRequest
  >({
    mutationFn: (input) => revokeConversationShare(input),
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
