import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  rejectAssistantAction,
  type RejectAssistantActionRequest,
  type RejectAssistantActionResponse,
} from "../../api/team/reject-assistant-action";
export function useRejectAssistantAction(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RejectAssistantActionResponse,
    PortalProblem,
    RejectAssistantActionRequest
  >({
    mutationFn: (input) => rejectAssistantAction(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listAssistantPendingActions",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getAssistantPendingAction",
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
