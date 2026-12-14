import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listWorkflowRunsQuery,
  type ListWorkflowRunsRequest,
} from "../../api/team/list-workflow-runs";
export function useListWorkflowRuns(
  input: ListWorkflowRunsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listWorkflowRunsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.workflowId),
  });
}
