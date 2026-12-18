import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-messages"][":messageId"][
    "reactions"
  ].$delete;
export type RemoveMessageReactionRequest = InferRequestType<typeof endpoint>;
export type RemoveMessageReactionResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const removeMessageReactionKey = (
  input: RemoveMessageReactionRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "removeMessageReaction",
    input,
  );
export async function removeMessageReaction(
  input: RemoveMessageReactionRequest,
): Promise<RemoveMessageReactionResponse> {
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
