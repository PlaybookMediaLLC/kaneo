import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  addStatusSubscriber,
  type AddStatusSubscriberRequest,
  type AddStatusSubscriberResponse,
} from "../../api/team/add-status-subscriber";
export function useAddStatusSubscriber(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    AddStatusSubscriberResponse,
    PortalProblem,
    AddStatusSubscriberRequest
  >({
    mutationFn: (input) => addStatusSubscriber(input),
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
