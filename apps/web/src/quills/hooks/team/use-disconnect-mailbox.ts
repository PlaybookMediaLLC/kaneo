import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  disconnectMailbox,
  type DisconnectMailboxRequest,
  type DisconnectMailboxResponse,
} from "../../api/team/disconnect-mailbox";
export function useDisconnectMailbox(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DisconnectMailboxResponse,
    PortalProblem,
    DisconnectMailboxRequest
  >({
    mutationFn: (input) => disconnectMailbox(input),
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
