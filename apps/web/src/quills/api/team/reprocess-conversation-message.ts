import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-messages"][":messageId"][
    "reprocess"
  ].$post;
export type ReprocessConversationMessageRequest = InferRequestType<
  typeof endpoint
>;
export type ReprocessConversationMessageResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const reprocessConversationMessageKey = (
  input: ReprocessConversationMessageRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "reprocessConversationMessage",
    input,
  );
export async function reprocessConversationMessage(
  input: ReprocessConversationMessageRequest,
): Promise<ReprocessConversationMessageResponse> {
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
