import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getCsatReportQuery,
  type GetCsatReportRequest,
} from "../../api/team/get-csat-report";
export function useGetCsatReport(input: GetCsatReportRequest, viewer: Viewer) {
  return useQuery({
    ...getCsatReportQuery(input, viewer),
    enabled: Boolean(
      input.param.workspaceId && input.query.from && input.query.to,
    ),
  });
}
