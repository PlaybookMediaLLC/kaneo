import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateConnector,
  type UpdateConnectorRequest,
  type UpdateConnectorResponse,
} from "../../api/team/update-connector";
export function useUpdateConnector(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateConnectorResponse,
    PortalProblem,
    UpdateConnectorRequest
  >({
    mutationFn: (input) => updateConnector(input),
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
