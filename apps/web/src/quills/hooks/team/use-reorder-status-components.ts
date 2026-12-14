import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  reorderStatusComponents,
  type ReorderStatusComponentsRequest,
  type ReorderStatusComponentsResponse,
} from "../../api/team/reorder-status-components";
export function useReorderStatusComponents(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReorderStatusComponentsResponse,
    PortalProblem,
    ReorderStatusComponentsRequest
  >({
    mutationFn: (input) => reorderStatusComponents(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listStatusComponents",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getStatusSummary",
          ),
        }),
      ]);
    },
  });
}
