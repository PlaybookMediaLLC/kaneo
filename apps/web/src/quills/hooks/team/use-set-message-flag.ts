import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setMessageFlag,
  type SetMessageFlagRequest,
  type SetMessageFlagResponse,
} from "../../api/team/set-message-flag";
export function useSetMessageFlag(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SetMessageFlagResponse,
    PortalProblem,
    SetMessageFlagRequest
  >({
    mutationFn: (input) => setMessageFlag(input),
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
