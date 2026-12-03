import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createVerifiedRelease,
  type CreateVerifiedReleaseRequest,
  type CreateVerifiedReleaseResponse,
} from "../../api/team/create-verified-release";
export function useCreateVerifiedRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateVerifiedReleaseResponse,
    PortalProblem,
    CreateVerifiedReleaseRequest
  >({
    mutationFn: (input) => createVerifiedRelease(input),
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
            "getTeamCounts",
          ),
        }),
      ]);
    },
  });
}
