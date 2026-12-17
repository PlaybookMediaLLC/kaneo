import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listAssistantDocumentsQuery,
  type ListAssistantDocumentsRequest,
} from "../../api/team/list-assistant-documents";
export function useListAssistantDocuments(
  input: ListAssistantDocumentsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantDocumentsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
