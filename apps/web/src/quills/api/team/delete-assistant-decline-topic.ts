import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["decline-topics"][":topicId"]
    .$delete;
export type DeleteAssistantDeclineTopicRequest = InferRequestType<
  typeof endpoint
>;
export type DeleteAssistantDeclineTopicResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteAssistantDeclineTopicKey = (
  input: DeleteAssistantDeclineTopicRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteAssistantDeclineTopic",
    input,
  );
export async function deleteAssistantDeclineTopic(
  input: DeleteAssistantDeclineTopicRequest,
): Promise<DeleteAssistantDeclineTopicResponse> {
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
