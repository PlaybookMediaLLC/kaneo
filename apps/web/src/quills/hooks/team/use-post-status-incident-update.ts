import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  postStatusIncidentUpdate,
  type PostStatusIncidentUpdateRequest,
  type PostStatusIncidentUpdateResponse,
} from "../../api/team/post-status-incident-update";
export function usePostStatusIncidentUpdate(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PostStatusIncidentUpdateResponse,
    PortalProblem,
    PostStatusIncidentUpdateRequest
  >({
    mutationFn: (input) => postStatusIncidentUpdate(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listStatusIncidents",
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
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listStatusComponents",
          ),
        }),
      ]);
    },
  });
}
