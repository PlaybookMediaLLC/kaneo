import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-messages"][":messageId"]
    .$patch;
export type UpdateConversationMessageRequest = InferRequestType<
  typeof endpoint
>;
export type UpdateConversationMessageResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const updateConversationMessageKey = (
  input: UpdateConversationMessageRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateConversationMessage",
    input,
  );
export async function updateConversationMessage(
  input: UpdateConversationMessageRequest,
): Promise<UpdateConversationMessageResponse> {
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
