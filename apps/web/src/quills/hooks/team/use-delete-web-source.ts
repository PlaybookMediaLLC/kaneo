import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteWebSource,
  type DeleteWebSourceRequest,
  type DeleteWebSourceResponse,
} from "../../api/team/delete-web-source";
export function useDeleteWebSource(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteWebSourceResponse,
    PortalProblem,
    DeleteWebSourceRequest
  >({
    mutationFn: (input) => deleteWebSource(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listWebSources",
        ),
      });
    },
  });
}
