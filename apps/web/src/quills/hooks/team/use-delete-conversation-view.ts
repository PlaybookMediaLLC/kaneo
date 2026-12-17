import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteConversationView,
  type DeleteConversationViewRequest,
  type DeleteConversationViewResponse,
} from "../../api/team/delete-conversation-view";
export function useDeleteConversationView(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteConversationViewResponse,
    PortalProblem,
    DeleteConversationViewRequest
  >({
    mutationFn: (input) => deleteConversationView(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listConversationViews",
        ),
      });
    },
  });
}
