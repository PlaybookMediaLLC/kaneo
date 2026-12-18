import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-messages"][":messageId"]
    .$delete;
export type DeleteConversationMessageRequest = InferRequestType<
  typeof endpoint
>;
export type DeleteConversationMessageResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteConversationMessageKey = (
  input: DeleteConversationMessageRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteConversationMessage",
    input,
  );
export async function deleteConversationMessage(
  input: DeleteConversationMessageRequest,
): Promise<DeleteConversationMessageResponse> {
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
