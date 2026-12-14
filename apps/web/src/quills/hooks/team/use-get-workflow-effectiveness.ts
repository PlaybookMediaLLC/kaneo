import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getWorkflowEffectivenessQuery,
  type GetWorkflowEffectivenessRequest,
} from "../../api/team/get-workflow-effectiveness";
export function useGetWorkflowEffectiveness(
  input: GetWorkflowEffectivenessRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getWorkflowEffectivenessQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
