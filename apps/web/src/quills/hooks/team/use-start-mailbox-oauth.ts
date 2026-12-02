import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  startMailboxOAuth,
  type StartMailboxOAuthRequest,
  type StartMailboxOAuthResponse,
} from "../../api/team/start-mailbox-oauth";
export function useStartMailboxOAuth(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    StartMailboxOAuthResponse,
    PortalProblem,
    StartMailboxOAuthRequest
  >({
    mutationFn: (input) => startMailboxOAuth(input),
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
export const useStartMailboxOauth = useStartMailboxOAuth;
