import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"]["drafts"]
    .$delete;
export type DeleteConversationDraftRequest = InferRequestType<typeof endpoint>;
export type DeleteConversationDraftResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteConversationDraftKey = (
  input: DeleteConversationDraftRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteConversationDraft",
    input,
  );
export async function deleteConversationDraft(
  input: DeleteConversationDraftRequest,
): Promise<DeleteConversationDraftResponse> {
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
