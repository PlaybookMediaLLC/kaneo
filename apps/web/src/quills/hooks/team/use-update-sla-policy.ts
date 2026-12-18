import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateSlaPolicy,
  type UpdateSlaPolicyRequest,
  type UpdateSlaPolicyResponse,
} from "../../api/team/update-sla-policy";
export function useUpdateSlaPolicy(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateSlaPolicyResponse,
    PortalProblem,
    UpdateSlaPolicyRequest
  >({
    mutationFn: (input) => updateSlaPolicy(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listSlaPolicies",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listSlaPolicyOptions",
          ),
        }),
      ]);
    },
  });
}
