import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteStatusTemplate,
  type DeleteStatusTemplateRequest,
  type DeleteStatusTemplateResponse,
} from "../../api/team/delete-status-template";
export function useDeleteStatusTemplate(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteStatusTemplateResponse,
    PortalProblem,
    DeleteStatusTemplateRequest
  >({
    mutationFn: (input) => deleteStatusTemplate(input),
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
