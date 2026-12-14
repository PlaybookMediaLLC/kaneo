import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["conversations"][":conversationId"][
    "assistant-drafts"
  ].$get;
export type ListConversationAssistantDraftsRequest = InferRequestType<
  typeof endpoint
>;
export type ListConversationAssistantDraftsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listConversationAssistantDraftsKey = (
  input: ListConversationAssistantDraftsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listConversationAssistantDrafts",
    input,
  );
export async function listConversationAssistantDrafts(
  input: ListConversationAssistantDraftsRequest,
): Promise<ListConversationAssistantDraftsResponse> {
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
export const listConversationAssistantDraftsQuery = (
  input: ListConversationAssistantDraftsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListConversationAssistantDraftsResponse, PortalProblem>({
    queryKey: listConversationAssistantDraftsKey(input, viewer),
    queryFn: () => listConversationAssistantDrafts(input),
  });
