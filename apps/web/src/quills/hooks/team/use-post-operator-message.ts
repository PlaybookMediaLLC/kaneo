import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  postOperatorMessage,
  type PostOperatorMessageRequest,
  type PostOperatorMessageResponse,
} from "../../api/team/post-operator-message";
export function usePostOperatorMessage(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PostOperatorMessageResponse,
    PortalProblem,
    PostOperatorMessageRequest
  >({
    mutationFn: (input) => postOperatorMessage(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getOperatorThread",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listOperatorThreads",
          ),
        }),
      ]);
    },
  });
}
