import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  startConnectorOAuth,
  type StartConnectorOAuthRequest,
  type StartConnectorOAuthResponse,
} from "../../api/team/start-connector-oauth";
export function useStartConnectorOAuth(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    StartConnectorOAuthResponse,
    PortalProblem,
    StartConnectorOAuthRequest
  >({
    mutationFn: (input) => startConnectorOAuth(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listConnectors",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getConnector",
          ),
        }),
      ]);
    },
  });
}
export const useStartConnectorOauth = useStartConnectorOAuth;
