import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createStatusComponent,
  type CreateStatusComponentRequest,
  type CreateStatusComponentResponse,
} from "../../api/team/create-status-component";
export function useCreateStatusComponent(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateStatusComponentResponse,
    PortalProblem,
    CreateStatusComponentRequest
  >({
    mutationFn: (input) => createStatusComponent(input),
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
