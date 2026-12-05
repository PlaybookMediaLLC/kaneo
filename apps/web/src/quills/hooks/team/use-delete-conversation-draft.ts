import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteConversationDraft,
  type DeleteConversationDraftRequest,
  type DeleteConversationDraftResponse,
} from "../../api/team/delete-conversation-draft";
export function useDeleteConversationDraft(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteConversationDraftResponse,
    PortalProblem,
    DeleteConversationDraftRequest
  >({
    mutationFn: (input) => deleteConversationDraft(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getConversationDraft",
        ),
      });
    },
  });
}
