import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteWidgetIcon,
  type DeleteWidgetIconRequest,
  type DeleteWidgetIconResponse,
} from "../../api/team/delete-widget-icon";
export function useDeleteWidgetIcon(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteWidgetIconResponse,
    PortalProblem,
    DeleteWidgetIconRequest
  >({
    mutationFn: (input) => deleteWidgetIcon(input),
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
