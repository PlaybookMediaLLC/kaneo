import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-messages"][":messageId"][
    "send-now"
  ].$post;
export type SendScheduledMessageNowRequest = InferRequestType<typeof endpoint>;
export type SendScheduledMessageNowResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const sendScheduledMessageNowKey = (
  input: SendScheduledMessageNowRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "sendScheduledMessageNow",
    input,
  );

export async function sendScheduledMessageNow(
  input: SendScheduledMessageNowRequest,
): Promise<SendScheduledMessageNowResponse> {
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
