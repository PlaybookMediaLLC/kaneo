import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createSlaPolicy,
  type CreateSlaPolicyRequest,
  type CreateSlaPolicyResponse,
} from "../../api/team/create-sla-policy";
export function useCreateSlaPolicy(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateSlaPolicyResponse,
    PortalProblem,
    CreateSlaPolicyRequest
  >({
    mutationFn: (input) => createSlaPolicy(input),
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
