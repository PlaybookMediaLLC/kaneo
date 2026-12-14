import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  removeStatusSubscriber,
  type RemoveStatusSubscriberRequest,
  type RemoveStatusSubscriberResponse,
} from "../../api/team/remove-status-subscriber";
export function useRemoveStatusSubscriber(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RemoveStatusSubscriberResponse,
    PortalProblem,
    RemoveStatusSubscriberRequest
  >({
    mutationFn: (input) => removeStatusSubscriber(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listStatusSubscribers",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getStatusSummary",
          ),
        }),
      ]);
    },
  });
}
