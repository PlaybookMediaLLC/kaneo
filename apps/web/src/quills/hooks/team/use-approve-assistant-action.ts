import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  approveAssistantAction,
  type ApproveAssistantActionRequest,
  type ApproveAssistantActionResponse,
} from "../../api/team/approve-assistant-action";
export function useApproveAssistantAction(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ApproveAssistantActionResponse,
    PortalProblem,
    ApproveAssistantActionRequest
  >({
    mutationFn: (input) => approveAssistantAction(input),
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
