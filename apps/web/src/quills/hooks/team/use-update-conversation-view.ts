import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateConversationView,
  type UpdateConversationViewRequest,
  type UpdateConversationViewResponse,
} from "../../api/team/update-conversation-view";
export function useUpdateConversationView(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateConversationViewResponse,
    PortalProblem,
    UpdateConversationViewRequest
  >({
    mutationFn: (input) => updateConversationView(input),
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
