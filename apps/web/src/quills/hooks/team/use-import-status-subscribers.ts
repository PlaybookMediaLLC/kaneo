import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  importStatusSubscribers,
  type ImportStatusSubscribersRequest,
  type ImportStatusSubscribersResponse,
} from "../../api/team/import-status-subscribers";
export function useImportStatusSubscribers(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ImportStatusSubscribersResponse,
    PortalProblem,
    ImportStatusSubscribersRequest
  >({
    mutationFn: (input) => importStatusSubscribers(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listStatusSubscribers",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getStatusSummary",
          ),
        }),
      ]);
    },
  });
}
