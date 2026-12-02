import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateMailbox,
  type UpdateMailboxRequest,
  type UpdateMailboxResponse,
} from "../../api/team/update-mailbox";
export function useUpdateMailbox(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateMailboxResponse,
    PortalProblem,
    UpdateMailboxRequest
  >({
    mutationFn: (input) => updateMailbox(input),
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
