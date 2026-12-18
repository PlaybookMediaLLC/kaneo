import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["connectors"][":connectorId"]
    .$patch;
export type UpdateConnectorRequest = InferRequestType<typeof endpoint>;
export type UpdateConnectorResponse = InferResponseType<typeof endpoint, 200>;
export const updateConnectorKey = (
  input: UpdateConnectorRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "updateConnector", input);
export async function updateConnector(
  input: UpdateConnectorRequest,
): Promise<UpdateConnectorResponse> {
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
