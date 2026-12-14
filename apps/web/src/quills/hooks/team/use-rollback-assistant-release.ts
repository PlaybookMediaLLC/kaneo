import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  rollbackAssistantRelease,
  type RollbackAssistantReleaseRequest,
  type RollbackAssistantReleaseResponse,
} from "../../api/team/rollback-assistant-release";
export function useRollbackAssistantRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RollbackAssistantReleaseResponse,
    PortalProblem,
    RollbackAssistantReleaseRequest
  >({
    mutationFn: (input) => rollbackAssistantRelease(input),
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
