import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["connectors"][":connectorId"]
    .$get;
export type GetConnectorRequest = InferRequestType<typeof endpoint>;
export type GetConnectorResponse = InferResponseType<typeof endpoint, 200>;
export const getConnectorKey = (input: GetConnectorRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getConnector", input);
export async function getConnector(
  input: GetConnectorRequest,
): Promise<GetConnectorResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
export const getConnectorQuery = (input: GetConnectorRequest, viewer: Viewer) =>
  queryOptions<GetConnectorResponse, PortalProblem>({
    queryKey: getConnectorKey(input, viewer),
    queryFn: () => getConnector(input),
  });
