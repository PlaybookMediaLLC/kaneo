import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["connectors"][":connectorId"][
    "refresh"
  ].$post;
export type RefreshConnectorRequest = InferRequestType<typeof endpoint>;
export type RefreshConnectorResponse = InferResponseType<typeof endpoint, 200>;
export const refreshConnectorKey = (
  input: RefreshConnectorRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "refreshConnector", input);
export async function refreshConnector(
  input: RefreshConnectorRequest,
): Promise<RefreshConnectorResponse> {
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
