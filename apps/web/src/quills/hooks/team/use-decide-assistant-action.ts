import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  decideAssistantAction,
  type DecideAssistantActionRequest,
  type DecideAssistantActionResponse,
} from "../../api/team/decide-assistant-action";
export function useDecideAssistantAction(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DecideAssistantActionResponse,
    PortalProblem,
    DecideAssistantActionRequest
  >({
    mutationFn: (input) => decideAssistantAction(input),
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
