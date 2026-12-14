import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteConnector,
  type DeleteConnectorRequest,
  type DeleteConnectorResponse,
} from "../../api/team/delete-connector";
export function useDeleteConnector(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteConnectorResponse,
    PortalProblem,
    DeleteConnectorRequest
  >({
    mutationFn: (input) => deleteConnector(input),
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
