import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateSegment,
  type UpdateSegmentRequest,
  type UpdateSegmentResponse,
} from "../../api/team/update-segment";
export function useUpdateSegment(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateSegmentResponse,
    PortalProblem,
    UpdateSegmentRequest
  >({
    mutationFn: (input) => updateSegment(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listSegments",
        ),
      });
    },
  });
}
