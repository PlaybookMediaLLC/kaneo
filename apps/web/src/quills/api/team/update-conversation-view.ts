import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-views"][":viewId"].$patch;
export type UpdateConversationViewRequest = InferRequestType<typeof endpoint>;
export type UpdateConversationViewResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const updateConversationViewKey = (
  input: UpdateConversationViewRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateConversationView",
    input,
  );
export async function updateConversationView(
  input: UpdateConversationViewRequest,
): Promise<UpdateConversationViewResponse> {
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
