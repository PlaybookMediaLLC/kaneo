import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"]["unread"]
    .$post;
export type MarkConversationUnreadFromMessageRequest = InferRequestType<
  typeof endpoint
>;
export type MarkConversationUnreadFromMessageResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const markConversationUnreadFromMessageKey = (
  input: MarkConversationUnreadFromMessageRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "markConversationUnreadFromMessage",
    input,
  );
export async function markConversationUnreadFromMessage(
  input: MarkConversationUnreadFromMessageRequest,
): Promise<MarkConversationUnreadFromMessageResponse> {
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
