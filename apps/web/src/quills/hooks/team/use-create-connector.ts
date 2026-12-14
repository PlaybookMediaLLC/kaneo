import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createConnector,
  type CreateConnectorRequest,
  type CreateConnectorResponse,
} from "../../api/team/create-connector";
export function useCreateConnector(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateConnectorResponse,
    PortalProblem,
    CreateConnectorRequest
  >({
    mutationFn: (input) => createConnector(input),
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
