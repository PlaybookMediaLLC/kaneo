import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  refreshConnector,
  type RefreshConnectorRequest,
  type RefreshConnectorResponse,
} from "../../api/team/refresh-connector";
export function useRefreshConnector(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RefreshConnectorResponse,
    PortalProblem,
    RefreshConnectorRequest
  >({
    mutationFn: (input) => refreshConnector(input),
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
