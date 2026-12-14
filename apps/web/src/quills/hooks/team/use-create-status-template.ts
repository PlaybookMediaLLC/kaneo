import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createStatusTemplate,
  type CreateStatusTemplateRequest,
  type CreateStatusTemplateResponse,
} from "../../api/team/create-status-template";
export function useCreateStatusTemplate(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateStatusTemplateResponse,
    PortalProblem,
    CreateStatusTemplateRequest
  >({
    mutationFn: (input) => createStatusTemplate(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listStatusTemplates",
        ),
      });
    },
  });
}
