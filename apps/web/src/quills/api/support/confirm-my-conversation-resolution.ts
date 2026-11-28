import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills-public"][":workspace"]["support"]["conversations"][
    ":conversationId"
  ]["confirm-resolution"].$post;
export type ConfirmMyConversationResolutionRequest = InferRequestType<
  typeof endpoint
>;
export type ConfirmMyConversationResolutionResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const confirmMyConversationResolutionKey = (
  input: ConfirmMyConversationResolutionRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspace,
    viewer,
    "support",
    "confirmMyConversationResolution",
    input,
  );
export async function confirmMyConversationResolution(
  input: ConfirmMyConversationResolutionRequest,
): Promise<ConfirmMyConversationResolutionResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok) throw await toPortalProblem(response, "record", false);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
