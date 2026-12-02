import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  connectImapMailbox,
  type ConnectImapMailboxRequest,
  type ConnectImapMailboxResponse,
} from "../../api/team/connect-imap-mailbox";
export function useConnectImapMailbox(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ConnectImapMailboxResponse,
    PortalProblem,
    ConnectImapMailboxRequest
  >({
    mutationFn: (input) => connectImapMailbox(input),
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
