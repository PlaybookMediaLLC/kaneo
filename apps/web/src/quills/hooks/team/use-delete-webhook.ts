import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteWebhook,
  type DeleteWebhookRequest,
  type DeleteWebhookResponse,
} from "../../api/team/delete-webhook";
export function useDeleteWebhook(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteWebhookResponse,
    PortalProblem,
    DeleteWebhookRequest
  >({
    mutationFn: (input) => deleteWebhook(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listWebhooks",
        ),
      });
    },
  });
}
