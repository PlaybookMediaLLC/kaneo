import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  saveConversationDraft,
  type SaveConversationDraftRequest,
  type SaveConversationDraftResponse,
} from "../../api/team/save-conversation-draft";
export function useSaveConversationDraft(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SaveConversationDraftResponse,
    PortalProblem,
    SaveConversationDraftRequest
  >({
    mutationFn: (input) => saveConversationDraft(input),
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
