import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getConnectorQuery,
  type GetConnectorRequest,
} from "../../api/team/get-connector";
export function useGetConnector(input: GetConnectorRequest, viewer: Viewer) {
  return useQuery({
    ...getConnectorQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.connectorId),
  });
}
