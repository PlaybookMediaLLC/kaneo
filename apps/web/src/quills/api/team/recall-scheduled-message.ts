import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-messages"][":messageId"][
    "recall"
  ].$post;
export type RecallScheduledMessageRequest = InferRequestType<typeof endpoint>;
export type RecallScheduledMessageResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const recallScheduledMessageKey = (
  input: RecallScheduledMessageRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "recallScheduledMessage",
    input,
  );

export async function recallScheduledMessage(
  input: RecallScheduledMessageRequest,
): Promise<RecallScheduledMessageResponse> {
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
