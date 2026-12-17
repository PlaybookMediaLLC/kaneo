import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  uploadAssistantDocument,
  type UploadAssistantDocumentRequest,
  type UploadAssistantDocumentResponse,
} from "../../api/team/upload-assistant-document";
export function useUploadAssistantDocument(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UploadAssistantDocumentResponse,
    PortalProblem,
    UploadAssistantDocumentRequest
  >({
    mutationFn: (input) => uploadAssistantDocument(input),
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
