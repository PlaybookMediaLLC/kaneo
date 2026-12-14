import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getWorkflowQuery,
  type GetWorkflowRequest,
} from "../../api/team/get-workflow";
export function useGetWorkflow(input: GetWorkflowRequest, viewer: Viewer) {
  return useQuery({
    ...getWorkflowQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.workflowId),
  });
}
