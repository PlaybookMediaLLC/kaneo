import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  requestEmbeddingBackfill,
  type RequestEmbeddingBackfillRequest,
  type RequestEmbeddingBackfillResponse,
} from "../../api/team/request-embedding-backfill";
export function useRequestEmbeddingBackfill(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RequestEmbeddingBackfillResponse,
    PortalProblem,
    RequestEmbeddingBackfillRequest
  >({
    mutationFn: (input) => requestEmbeddingBackfill(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getAssistantSettings",
        ),
      });
    },
  });
}
