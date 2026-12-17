import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-messages"][":messageId"][
    "flag"
  ].$delete;
export type RemoveMessageFlagRequest = InferRequestType<typeof endpoint>;
export type RemoveMessageFlagResponse = InferResponseType<typeof endpoint, 200>;
export const removeMessageFlagKey = (
  input: RemoveMessageFlagRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "removeMessageFlag",
    input,
  );
export async function removeMessageFlag(
  input: RemoveMessageFlagRequest,
): Promise<RemoveMessageFlagResponse> {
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
