import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"][
    "shares"
  ][":shareId"].$delete;
export type RevokeConversationShareRequest = InferRequestType<typeof endpoint>;
export type RevokeConversationShareResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const revokeConversationShareKey = (
  input: RevokeConversationShareRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "revokeConversationShare",
    input,
  );
export async function revokeConversationShare(
  input: RevokeConversationShareRequest,
): Promise<RevokeConversationShareResponse> {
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
