import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reconnectMailbox,
  type ReconnectMailboxRequest,
  type ReconnectMailboxResponse,
} from "../../api/team/reconnect-mailbox";
export function useReconnectMailbox(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReconnectMailboxResponse,
    PortalProblem,
    ReconnectMailboxRequest
  >({
    mutationFn: (input) => reconnectMailbox(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listMailboxes",
        ),
      });
    },
  });
}
