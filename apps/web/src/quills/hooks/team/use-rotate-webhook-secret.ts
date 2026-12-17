import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  rotateWebhookSecret,
  type RotateWebhookSecretRequest,
  type RotateWebhookSecretResponse,
} from "../../api/team/rotate-webhook-secret";
export function useRotateWebhookSecret(
  viewer: Viewer,
  onSecret?: (value: string) => void,
) {
  const queryClient = useQueryClient();
  return useMutation<
    RotateWebhookSecretResponse["webhook"],
    PortalProblem,
    RotateWebhookSecretRequest
  >({
    gcTime: 0,
    mutationFn: async (input) => {
      // Never retain a signing secret in the mutation cache.
      const { webhook, secret } = await rotateWebhookSecret(input);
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
