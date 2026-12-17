import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  uploadAssistantPdfDocument,
  type UploadAssistantPdfDocumentRequest,
  type UploadAssistantPdfDocumentResponse,
} from "../../api/team/upload-assistant-pdf-document";
export function useUploadAssistantPdfDocument(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UploadAssistantPdfDocumentResponse,
    PortalProblem,
    UploadAssistantPdfDocumentRequest
  >({
    mutationFn: (input) => uploadAssistantPdfDocument(input),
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
