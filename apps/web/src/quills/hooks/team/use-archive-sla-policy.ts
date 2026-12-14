import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  archiveSlaPolicy,
  type ArchiveSlaPolicyRequest,
  type ArchiveSlaPolicyResponse,
} from "../../api/team/archive-sla-policy";
export function useArchiveSlaPolicy(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ArchiveSlaPolicyResponse,
    PortalProblem,
    ArchiveSlaPolicyRequest
  >({
    mutationFn: (input) => archiveSlaPolicy(input),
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
