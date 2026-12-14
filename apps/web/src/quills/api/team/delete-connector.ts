import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["connectors"][":connectorId"]
    .$delete;
export type DeleteConnectorRequest = InferRequestType<typeof endpoint>;
export type DeleteConnectorResponse = InferResponseType<typeof endpoint, 200>;
export const deleteConnectorKey = (
  input: DeleteConnectorRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "deleteConnector", input);
export async function deleteConnector(
  input: DeleteConnectorRequest,
): Promise<DeleteConnectorResponse> {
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
