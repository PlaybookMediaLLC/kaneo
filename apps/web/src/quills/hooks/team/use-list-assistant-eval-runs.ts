import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listAssistantEvalRunsQuery,
  type ListAssistantEvalRunsRequest,
} from "../../api/team/list-assistant-eval-runs";
export function useListAssistantEvalRuns(
  input: ListAssistantEvalRunsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantEvalRunsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
