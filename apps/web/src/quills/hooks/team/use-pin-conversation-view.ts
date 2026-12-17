import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  pinConversationView,
  type PinConversationViewRequest,
  type PinConversationViewResponse,
} from "../../api/team/pin-conversation-view";
export function usePinConversationView(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PinConversationViewResponse,
    PortalProblem,
    PinConversationViewRequest
  >({
    mutationFn: (input) => pinConversationView(input),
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
