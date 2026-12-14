import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  dismissAssistantDraft,
  type DismissAssistantDraftRequest,
  type DismissAssistantDraftResponse,
} from "../../api/team/dismiss-assistant-draft";
export function useDismissAssistantDraft(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DismissAssistantDraftResponse,
    PortalProblem,
    DismissAssistantDraftRequest
  >({
    mutationFn: (input) => dismissAssistantDraft(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listConversationAssistantDrafts",
        ),
      });
    },
  });
}
