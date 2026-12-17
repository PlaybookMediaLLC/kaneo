import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteSnippet,
  type DeleteSnippetRequest,
  type DeleteSnippetResponse,
} from "../../api/team/delete-snippet";
export function useDeleteSnippet(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteSnippetResponse,
    PortalProblem,
    DeleteSnippetRequest
  >({
    mutationFn: (input) => deleteSnippet(input),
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
