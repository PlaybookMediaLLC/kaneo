import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getSlaOfficeHoursQuery,
  type GetSlaOfficeHoursRequest,
} from "../../api/team/get-sla-office-hours";
export function useGetSlaOfficeHours(
  input: GetSlaOfficeHoursRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getSlaOfficeHoursQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
