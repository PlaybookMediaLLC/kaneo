import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listAssistantPendingActionsQuery,
  type ListAssistantPendingActionsRequest,
} from "../../api/team/list-assistant-pending-actions";
export function useListAssistantPendingActions(
  input: ListAssistantPendingActionsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantPendingActionsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
