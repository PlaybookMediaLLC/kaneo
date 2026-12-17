import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  refreshWebSource,
  type RefreshWebSourceRequest,
  type RefreshWebSourceResponse,
} from "../../api/team/refresh-web-source";
export function useRefreshWebSource(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RefreshWebSourceResponse,
    PortalProblem,
    RefreshWebSourceRequest
  >({
    mutationFn: (input) => refreshWebSource(input),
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
