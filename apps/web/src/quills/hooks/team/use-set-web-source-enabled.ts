import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setWebSourceEnabled,
  type SetWebSourceEnabledRequest,
  type SetWebSourceEnabledResponse,
} from "../../api/team/set-web-source-enabled";
export function useSetWebSourceEnabled(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SetWebSourceEnabledResponse,
    PortalProblem,
    SetWebSourceEnabledRequest
  >({
    mutationFn: (input) => setWebSourceEnabled(input),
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
