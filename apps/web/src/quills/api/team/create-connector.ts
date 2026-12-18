import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["connectors"].$post;
export type CreateConnectorRequest = InferRequestType<typeof endpoint>;
export type CreateConnectorResponse = InferResponseType<typeof endpoint, 200>;
export const createConnectorKey = (
  input: CreateConnectorRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "createConnector", input);
export async function createConnector(
  input: CreateConnectorRequest,
): Promise<CreateConnectorResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok)
      throw await toPortalProblem(response, "teammate", false, true);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
