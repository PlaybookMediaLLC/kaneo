import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  putProjectStatusMap,
  type PutProjectStatusMapRequest,
  type PutProjectStatusMapResponse,
} from "../../api/team/put-project-status-map";
export function usePutProjectStatusMap(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PutProjectStatusMapResponse,
    PortalProblem,
    PutProjectStatusMapRequest
  >({
    mutationFn: (input) => putProjectStatusMap(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getProjectStatusMap",
        ),
      });
    },
  });
}
