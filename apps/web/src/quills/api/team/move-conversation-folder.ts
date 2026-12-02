import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"]["move"]
    .$post;
export type MoveConversationFolderRequest = InferRequestType<typeof endpoint>;
export type MoveConversationFolderResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const moveConversationFolderKey = (
  input: MoveConversationFolderRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "moveConversationFolder",
    input,
  );
export async function moveConversationFolder(
  input: MoveConversationFolderRequest,
): Promise<MoveConversationFolderResponse> {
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
