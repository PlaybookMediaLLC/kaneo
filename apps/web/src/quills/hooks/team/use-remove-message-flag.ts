import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  removeMessageFlag,
  type RemoveMessageFlagRequest,
  type RemoveMessageFlagResponse,
} from "../../api/team/remove-message-flag";
export function useRemoveMessageFlag(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RemoveMessageFlagResponse,
    PortalProblem,
    RemoveMessageFlagRequest
  >({
    mutationFn: (input) => removeMessageFlag(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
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
            "listFlaggedMessages",
          ),
        }),
      ]);
    },
  });
}
