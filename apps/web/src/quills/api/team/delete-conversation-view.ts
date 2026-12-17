import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversation-views"][":viewId"].$delete;
export type DeleteConversationViewRequest = InferRequestType<typeof endpoint>;
export type DeleteConversationViewResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteConversationViewKey = (
  input: DeleteConversationViewRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteConversationView",
    input,
  );
export async function deleteConversationView(
  input: DeleteConversationViewRequest,
): Promise<DeleteConversationViewResponse> {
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
