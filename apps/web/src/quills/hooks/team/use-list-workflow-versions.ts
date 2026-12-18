import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listWorkflowVersionsQuery,
  type ListWorkflowVersionsRequest,
} from "../../api/team/list-workflow-versions";
export function useListWorkflowVersions(
  input: ListWorkflowVersionsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listWorkflowVersionsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.workflowId),
  });
}
