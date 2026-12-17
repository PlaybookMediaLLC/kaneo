import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getWorkspaceContextQuery,
  type GetWorkspaceContextRequest,
} from "../../api/team/get-workspace-context";
export function useGetWorkspaceContext(
  input: GetWorkspaceContextRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getWorkspaceContextQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
