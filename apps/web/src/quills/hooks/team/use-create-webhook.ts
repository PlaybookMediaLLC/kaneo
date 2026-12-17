import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createWebhook,
  type CreateWebhookRequest,
  type CreateWebhookResponse,
} from "../../api/team/create-webhook";
export function useCreateWebhook(
  viewer: Viewer,
  onSecret?: (value: string) => void,
) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateWebhookResponse["webhook"],
    PortalProblem,
    CreateWebhookRequest
  >({
    gcTime: 0,
    mutationFn: async (input) => {
      // Never retain a signing secret in the mutation cache.
      const { webhook, secret } = await createWebhook(input);
      onSecret?.(secret);
      return webhook;
    },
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
