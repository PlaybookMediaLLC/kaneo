import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["connectors"][":connectorId"][
    "oauth"
  ].$post;
export type StartConnectorOAuthRequest = InferRequestType<typeof endpoint>;
export type StartConnectorOAuthResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const startConnectorOAuthKey = (
  input: StartConnectorOAuthRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "startConnectorOAuth",
    input,
  );
export async function startConnectorOAuth(
  input: StartConnectorOAuthRequest,
): Promise<StartConnectorOAuthResponse> {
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
