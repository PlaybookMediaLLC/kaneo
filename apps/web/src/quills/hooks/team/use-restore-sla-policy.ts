import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  restoreSlaPolicy,
  type RestoreSlaPolicyRequest,
  type RestoreSlaPolicyResponse,
} from "../../api/team/restore-sla-policy";
export function useRestoreSlaPolicy(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RestoreSlaPolicyResponse,
    PortalProblem,
    RestoreSlaPolicyRequest
  >({
    mutationFn: (input) => restoreSlaPolicy(input),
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
