import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  approveAssistantDraft,
  dismissAssistantDraft,
  listAssistantDraftsQuery,
  type ApproveAssistantDraftRequest,
  type ApproveAssistantDraftResponse,
  type DismissAssistantDraftRequest,
  type DismissAssistantDraftResponse,
  type ListAssistantDraftsRequest,
} from "../../api/team/assistant-drafts";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListAssistantDrafts(
  input: ListAssistantDraftsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantDraftsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.conversationId),
  });
}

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
            "listAssistantDrafts",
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
          "listAssistantDrafts",
        ),
      });
    },
  });
}
