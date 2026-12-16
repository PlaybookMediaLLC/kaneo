import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listRunnableWorkflowsQuery,
  type ListRunnableWorkflowsRequest,
} from "../../api/team/list-runnable-workflows";
export function useListRunnableWorkflows(
  input: ListRunnableWorkflowsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listRunnableWorkflowsQuery(input, viewer),
    refetchOnMount: "always",
    enabled: Boolean(input.param.workspaceId),
  });
}
