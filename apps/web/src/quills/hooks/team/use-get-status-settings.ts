import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getStatusSettingsQuery,
  type GetStatusSettingsRequest,
} from "../../api/team/get-status-settings";
export function useGetStatusSettings(
  input: GetStatusSettingsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getStatusSettingsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
