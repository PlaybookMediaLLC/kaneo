import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createSnippet,
  type CreateSnippetRequest,
  type CreateSnippetResponse,
} from "../../api/team/create-snippet";
export function useCreateSnippet(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateSnippetResponse,
    PortalProblem,
    CreateSnippetRequest
  >({
    mutationFn: (input) => createSnippet(input),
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
