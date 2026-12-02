import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  triggerMailboxSync,
  type TriggerMailboxSyncRequest,
  type TriggerMailboxSyncResponse,
} from "../../api/team/trigger-mailbox-sync";
export function useTriggerMailboxSync(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    TriggerMailboxSyncResponse,
    PortalProblem,
    TriggerMailboxSyncRequest
  >({
    mutationFn: (input) => triggerMailboxSync(input),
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
