import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listConnectorsQuery,
  type ListConnectorsRequest,
} from "../../api/team/list-connectors";
export function useListConnectors(
  input: ListConnectorsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listConnectorsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
