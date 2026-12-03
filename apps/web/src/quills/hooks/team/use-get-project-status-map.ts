import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getProjectStatusMapQuery,
  type GetProjectStatusMapRequest,
} from "../../api/team/get-project-status-map";
export function useGetProjectStatusMap(
  input: GetProjectStatusMapRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getProjectStatusMapQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.projectId),
  });
}
