import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  approveAssistantDraft,
  type ApproveAssistantDraftRequest,
  type ApproveAssistantDraftResponse,
} from "../../api/team/approve-assistant-draft";
export function useApproveAssistantDraft(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ApproveAssistantDraftResponse,
    PortalProblem,
    ApproveAssistantDraftRequest
  >({
    mutationFn: (input) => approveAssistantDraft(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listConversationAssistantDrafts",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listConversationMessages",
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
