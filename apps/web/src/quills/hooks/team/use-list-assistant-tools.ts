import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listAssistantToolsQuery,
  type ListAssistantToolsRequest,
} from "../../api/team/list-assistant-tools";
export function useListAssistantTools(
  input: ListAssistantToolsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantToolsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
