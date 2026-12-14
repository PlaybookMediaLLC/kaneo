import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  createConnector,
  deleteConnector,
  getConnectorQuery,
  listConnectorsQuery,
  refreshConnector,
  startConnectorOAuth,
  updateConnector,
  type CreateConnectorRequest,
  type CreateConnectorResponse,
  type DeleteConnectorRequest,
  type DeleteConnectorResponse,
  type GetConnectorRequest,
  type ListConnectorsRequest,
  type RefreshConnectorRequest,
  type RefreshConnectorResponse,
  type StartConnectorOAuthRequest,
  type StartConnectorOAuthResponse,
  type UpdateConnectorRequest,
  type UpdateConnectorResponse,
} from "../../api/team/connectors";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListConnectors(
  input: ListConnectorsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listConnectorsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useGetConnector(input: GetConnectorRequest, viewer: Viewer) {
  return useQuery({
    ...getConnectorQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.connectorId),
  });
}

function invalidateConnectors(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
  viewer: Viewer,
) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: quillsOperationKey(
        workspaceId,
        viewer,
        "team",
        "listConnectors",
      ),
    }),
    queryClient.invalidateQueries({
      queryKey: quillsOperationKey(workspaceId, viewer, "team", "getConnector"),
    }),
  ]);
}

export function useCreateConnector(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateConnectorResponse,
    PortalProblem,
    CreateConnectorRequest
  >({
    mutationFn: (input) => createConnector(input),
    onSuccess: async (_data, input) => {
      await invalidateConnectors(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useUpdateConnector(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateConnectorResponse,
    PortalProblem,
    UpdateConnectorRequest
  >({
    mutationFn: (input) => updateConnector(input),
    onSuccess: async (_data, input) => {
      await invalidateConnectors(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useDeleteConnector(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteConnectorResponse,
    PortalProblem,
    DeleteConnectorRequest
  >({
    mutationFn: (input) => deleteConnector(input),
    onSuccess: async (_data, input) => {
      await invalidateConnectors(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useRefreshConnector(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RefreshConnectorResponse,
    PortalProblem,
    RefreshConnectorRequest
  >({
    mutationFn: (input) => refreshConnector(input),
    onSuccess: async (_data, input) => {
      await invalidateConnectors(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useStartConnectorOAuth(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    StartConnectorOAuthResponse,
    PortalProblem,
    StartConnectorOAuthRequest
  >({
    mutationFn: (input) => startConnectorOAuth(input),
    onSuccess: async (_data, input) => {
      await invalidateConnectors(queryClient, input.param.workspaceId, viewer);
    },
  });
}
