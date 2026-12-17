import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  unpinConversationView,
  type UnpinConversationViewRequest,
  type UnpinConversationViewResponse,
} from "../../api/team/unpin-conversation-view";
export function useUnpinConversationView(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UnpinConversationViewResponse,
    PortalProblem,
    UnpinConversationViewRequest
  >({
    mutationFn: (input) => unpinConversationView(input),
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
