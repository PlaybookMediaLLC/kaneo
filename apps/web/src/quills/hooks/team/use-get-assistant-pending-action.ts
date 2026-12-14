import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getAssistantPendingActionQuery,
  type GetAssistantPendingActionRequest,
} from "../../api/team/get-assistant-pending-action";
export function useGetAssistantPendingAction(
  input: GetAssistantPendingActionRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getAssistantPendingActionQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.actionId),
  });
}
