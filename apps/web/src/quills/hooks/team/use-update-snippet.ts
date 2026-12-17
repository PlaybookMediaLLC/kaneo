import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateSnippet,
  type UpdateSnippetRequest,
  type UpdateSnippetResponse,
} from "../../api/team/update-snippet";
export function useUpdateSnippet(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateSnippetResponse,
    PortalProblem,
    UpdateSnippetRequest
  >({
    mutationFn: (input) => updateSnippet(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listSnippets",
        ),
      });
    },
  });
}
