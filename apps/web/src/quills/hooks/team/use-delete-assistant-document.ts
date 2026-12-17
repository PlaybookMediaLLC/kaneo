import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteAssistantDocument,
  type DeleteAssistantDocumentRequest,
  type DeleteAssistantDocumentResponse,
} from "../../api/team/delete-assistant-document";
export function useDeleteAssistantDocument(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteAssistantDocumentResponse,
    PortalProblem,
    DeleteAssistantDocumentRequest
  >({
    mutationFn: (input) => deleteAssistantDocument(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listAssistantDocuments",
        ),
      });
    },
  });
}
