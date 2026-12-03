import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"][
    "messages"
  ][":messageId"]["retry"].$post;
export type RetryConversationMessageSendRequest = InferRequestType<
  typeof endpoint
>;
export type RetryConversationMessageSendResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const retryConversationMessageSendKey = (
  input: RetryConversationMessageSendRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "retryConversationMessageSend",
    input,
  );
export async function retryConversationMessageSend(
  input: RetryConversationMessageSendRequest,
): Promise<RetryConversationMessageSendResponse> {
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
