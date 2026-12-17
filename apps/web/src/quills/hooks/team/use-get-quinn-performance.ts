import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getQuinnPerformanceQuery,
  type GetQuinnPerformanceRequest,
} from "../../api/team/get-quinn-performance";
export function useGetQuinnPerformance(
  input: GetQuinnPerformanceRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getQuinnPerformanceQuery(input, viewer),
    enabled: Boolean(
      input.param.workspaceId && input.query.from && input.query.to,
    ),
  });
}
