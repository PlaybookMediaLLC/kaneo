import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  approveVerifiedRelease,
  type ApproveVerifiedReleaseRequest,
  type ApproveVerifiedReleaseResponse,
} from "../../api/team/approve-verified-release";
export function useApproveVerifiedRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ApproveVerifiedReleaseResponse,
    PortalProblem,
    ApproveVerifiedReleaseRequest
  >({
    mutationFn: (input) => approveVerifiedRelease(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listVerifiedReleases",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getVerifiedRelease",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getTeamCounts",
          ),
        }),
      ]);
    },
  });
}
