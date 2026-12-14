import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listStatusIncidentsQuery,
  type ListStatusIncidentsRequest,
} from "../../api/team/list-status-incidents";
export function useListStatusIncidents(
  input: ListStatusIncidentsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listStatusIncidentsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
