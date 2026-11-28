import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"][
    "requester"
  ].$patch;
export type SetConversationRequesterRequest = InferRequestType<typeof endpoint>;
export type SetConversationRequesterResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const setConversationRequesterKey = (
  input: SetConversationRequesterRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "setConversationRequester",
    input,
  );
export async function setConversationRequester(
  input: SetConversationRequesterRequest,
): Promise<SetConversationRequesterResponse> {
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
