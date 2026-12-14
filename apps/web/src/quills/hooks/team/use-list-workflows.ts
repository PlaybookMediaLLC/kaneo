import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listWorkflowsQuery,
  type ListWorkflowsRequest,
} from "../../api/team/list-workflows";
export function useListWorkflows(input: ListWorkflowsRequest, viewer: Viewer) {
  return useQuery({
    ...listWorkflowsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
