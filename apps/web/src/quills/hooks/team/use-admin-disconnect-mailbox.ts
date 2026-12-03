import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  adminDisconnectMailbox,
  type AdminDisconnectMailboxRequest,
  type AdminDisconnectMailboxResponse,
} from "../../api/team/admin-disconnect-mailbox";
export function useAdminDisconnectMailbox(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    AdminDisconnectMailboxResponse,
    PortalProblem,
    AdminDisconnectMailboxRequest
  >({
    mutationFn: (input) => adminDisconnectMailbox(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listOffboardingMailboxes",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listMailboxes",
          ),
        }),
      ]);
    },
  });
}
