import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listWebhooksQuery,
  type ListWebhooksRequest,
} from "../../api/team/list-webhooks";
export function useListWebhooks(input: ListWebhooksRequest, viewer: Viewer) {
  return useQuery({
    ...listWebhooksQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
