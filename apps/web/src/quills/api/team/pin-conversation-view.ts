import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-views"][":viewId"]["pin"].$put;
export type PinConversationViewRequest = InferRequestType<typeof endpoint>;
export type PinConversationViewResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const pinConversationViewKey = (
  input: PinConversationViewRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "pinConversationView",
    input,
  );
export async function pinConversationView(
  input: PinConversationViewRequest,
): Promise<PinConversationViewResponse> {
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
