import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getCsatSettingsQuery,
  type GetCsatSettingsRequest,
} from "../../api/team/get-csat-settings";
export function useGetCsatSettings(
  input: GetCsatSettingsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getCsatSettingsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
