import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"]["shares"]
    .$post;
export type ShareConversationRequest = InferRequestType<typeof endpoint>;
export type ShareConversationResponse = InferResponseType<typeof endpoint, 200>;
export const shareConversationKey = (
  input: ShareConversationRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "shareConversation",
    input,
  );
export async function shareConversation(
  input: ShareConversationRequest,
): Promise<ShareConversationResponse> {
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
