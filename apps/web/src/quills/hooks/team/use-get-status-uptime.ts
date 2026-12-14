import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getStatusUptimeQuery,
  type GetStatusUptimeRequest,
} from "../../api/team/get-status-uptime";
export function useGetStatusUptime(
  input: GetStatusUptimeRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getStatusUptimeQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.query.componentIds),
  });
}
