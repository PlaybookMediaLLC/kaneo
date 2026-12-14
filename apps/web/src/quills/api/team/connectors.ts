import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toDetailedTeammateProblem } from "../errors";
import { quillsKey } from "../keys";

const base = client.quills[":workspaceId"].assistant.connectors;
const listEndpoint = base.$get;
const getEndpoint = base[":connectorId"].$get;
const createEndpoint = base.$post;
const updateEndpoint = base[":connectorId"].$patch;
const deleteEndpoint = base[":connectorId"].$delete;
const refreshEndpoint = base[":connectorId"].refresh.$post;
const oauthEndpoint = base[":connectorId"].oauth.$post;

export type ListConnectorsRequest = InferRequestType<typeof listEndpoint>;
export type ListConnectorsResponse = InferResponseType<
  typeof listEndpoint,
  200
>;
export type ConnectorSummaryItem = ListConnectorsResponse["items"][number];
export type GetConnectorRequest = InferRequestType<typeof getEndpoint>;
export type GetConnectorResponse = InferResponseType<typeof getEndpoint, 200>;
export type ConnectorToolItem = GetConnectorResponse["tools"][number];
export type ConnectorToolPolicy = ConnectorToolItem["policy"];
export type CreateConnectorRequest = InferRequestType<typeof createEndpoint>;
export type CreateConnectorResponse = InferResponseType<
  typeof createEndpoint,
  200
>;
export type UpdateConnectorRequest = InferRequestType<typeof updateEndpoint>;
export type UpdateConnectorResponse = InferResponseType<
  typeof updateEndpoint,
  200
>;
export type DeleteConnectorRequest = InferRequestType<typeof deleteEndpoint>;
export type DeleteConnectorResponse = InferResponseType<
  typeof deleteEndpoint,
  200
>;
export type RefreshConnectorRequest = InferRequestType<typeof refreshEndpoint>;
export type RefreshConnectorResponse = InferResponseType<
  typeof refreshEndpoint,
  200
>;
export type StartConnectorOAuthRequest = InferRequestType<typeof oauthEndpoint>;
export type StartConnectorOAuthResponse = InferResponseType<
  typeof oauthEndpoint,
  200
>;

async function runRequest<T>(call: () => Promise<Response>): Promise<T> {
  try {
    const response = await call();
    if (!response.ok) throw await toDetailedTeammateProblem(response);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}

export const listConnectorsKey = (
  input: ListConnectorsRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listConnectors", input);

export const getConnectorKey = (input: GetConnectorRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getConnector", input);

export const listConnectors = (input: ListConnectorsRequest) =>
  runRequest<ListConnectorsResponse>(() => listEndpoint(input));

export const getConnector = (input: GetConnectorRequest) =>
  runRequest<GetConnectorResponse>(() => getEndpoint(input));

export const createConnector = (input: CreateConnectorRequest) =>
  runRequest<CreateConnectorResponse>(() => createEndpoint(input));

export const updateConnector = (input: UpdateConnectorRequest) =>
  runRequest<UpdateConnectorResponse>(() => updateEndpoint(input));

export const deleteConnector = (input: DeleteConnectorRequest) =>
  runRequest<DeleteConnectorResponse>(() => deleteEndpoint(input));

export const refreshConnector = (input: RefreshConnectorRequest) =>
  runRequest<RefreshConnectorResponse>(() => refreshEndpoint(input));

export const startConnectorOAuth = (input: StartConnectorOAuthRequest) =>
  runRequest<StartConnectorOAuthResponse>(() => oauthEndpoint(input));

export const listConnectorsQuery = (
  input: ListConnectorsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListConnectorsResponse, PortalProblem>({
    queryKey: listConnectorsKey(input, viewer),
    queryFn: () => listConnectors(input),
  });

export const getConnectorQuery = (input: GetConnectorRequest, viewer: Viewer) =>
  queryOptions<GetConnectorResponse, PortalProblem>({
    queryKey: getConnectorKey(input, viewer),
    queryFn: () => getConnector(input),
  });
