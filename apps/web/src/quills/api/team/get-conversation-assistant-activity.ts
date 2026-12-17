import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"][
    "assistant-activity"
  ].$get;
export type GetConversationAssistantActivityRequest = InferRequestType<
  typeof endpoint
>;
export type GetConversationAssistantActivityResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getConversationAssistantActivityKey = (
  input: GetConversationAssistantActivityRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getConversationAssistantActivity",
    input,
  );
export async function getConversationAssistantActivity(
  input: GetConversationAssistantActivityRequest,
): Promise<GetConversationAssistantActivityResponse> {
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
export const getConversationAssistantActivityQuery = (
  input: GetConversationAssistantActivityRequest,
  viewer: Viewer,
) =>
  queryOptions<GetConversationAssistantActivityResponse, PortalProblem>({
    queryKey: getConversationAssistantActivityKey(input, viewer),
    queryFn: () => getConversationAssistantActivity(input),
  });
