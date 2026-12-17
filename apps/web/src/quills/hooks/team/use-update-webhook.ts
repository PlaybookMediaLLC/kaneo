import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateWebhook,
  type UpdateWebhookRequest,
  type UpdateWebhookResponse,
} from "../../api/team/update-webhook";
export function useUpdateWebhook(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateWebhookResponse,
    PortalProblem,
    UpdateWebhookRequest
  >({
    mutationFn: (input) => updateWebhook(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listWebhooks",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getWebhook",
          ),
        }),
      ]);
    },
  });
}
