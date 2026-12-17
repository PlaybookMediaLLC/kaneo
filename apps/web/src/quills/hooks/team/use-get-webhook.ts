import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getWebhookQuery,
  type GetWebhookRequest,
} from "../../api/team/get-webhook";
export function useGetWebhook(input: GetWebhookRequest, viewer: Viewer) {
  return useQuery({
    ...getWebhookQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.webhookId),
  });
}
