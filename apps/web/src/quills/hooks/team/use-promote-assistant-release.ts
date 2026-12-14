import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  promoteAssistantRelease,
  type PromoteAssistantReleaseRequest,
  type PromoteAssistantReleaseResponse,
} from "../../api/team/promote-assistant-release";
export function usePromoteAssistantRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PromoteAssistantReleaseResponse,
    PortalProblem,
    PromoteAssistantReleaseRequest
  >({
    mutationFn: (input) => promoteAssistantRelease(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listAssistantReleases",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getAssistantRelease",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "diffAssistantRelease",
          ),
        }),
      ]);
    },
  });
}
