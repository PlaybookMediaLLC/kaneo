import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createAssistantRelease,
  type CreateAssistantReleaseRequest,
  type CreateAssistantReleaseResponse,
} from "../../api/team/create-assistant-release";
export function useCreateAssistantRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateAssistantReleaseResponse,
    PortalProblem,
    CreateAssistantReleaseRequest
  >({
    mutationFn: (input) => createAssistantRelease(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listAssistantReleases",
        ),
      });
    },
  });
}
