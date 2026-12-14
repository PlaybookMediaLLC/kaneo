import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listWorkflowRunEventsQuery,
  type ListWorkflowRunEventsRequest,
} from "../../api/team/list-workflow-run-events";
export function useListWorkflowRunEvents(
  input: ListWorkflowRunEventsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listWorkflowRunEventsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.runId),
  });
}
