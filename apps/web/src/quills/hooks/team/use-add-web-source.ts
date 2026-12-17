import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  addWebSource,
  type AddWebSourceRequest,
  type AddWebSourceResponse,
} from "../../api/team/add-web-source";
export function useAddWebSource(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<AddWebSourceResponse, PortalProblem, AddWebSourceRequest>({
    mutationFn: (input) => addWebSource(input),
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
