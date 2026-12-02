import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  saveWidgetIconKey,
  type SaveWidgetIconKeyRequest,
  type SaveWidgetIconKeyResponse,
} from "../../api/team/save-widget-icon-key";
export function useSaveWidgetIconKey(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    SaveWidgetIconKeyResponse,
    PortalProblem,
    SaveWidgetIconKeyRequest
  >({
    mutationFn: (input) => saveWidgetIconKey(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getWidgetSettings",
        ),
      });
    },
  });
}
