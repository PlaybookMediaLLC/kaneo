import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["decline-topics"].$post;
export type CreateAssistantDeclineTopicRequest = InferRequestType<
  typeof endpoint
>;
export type CreateAssistantDeclineTopicResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createAssistantDeclineTopicKey = (
  input: CreateAssistantDeclineTopicRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createAssistantDeclineTopic",
    input,
  );
export async function createAssistantDeclineTopic(
  input: CreateAssistantDeclineTopicRequest,
): Promise<CreateAssistantDeclineTopicResponse> {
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
