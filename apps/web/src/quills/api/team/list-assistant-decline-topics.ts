import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["decline-topics"].$get;
export type ListAssistantDeclineTopicsRequest = InferRequestType<
  typeof endpoint
>;
export type ListAssistantDeclineTopicsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listAssistantDeclineTopicsKey = (
  input: ListAssistantDeclineTopicsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantDeclineTopics",
    input,
  );
export async function listAssistantDeclineTopics(
  input: ListAssistantDeclineTopicsRequest,
): Promise<ListAssistantDeclineTopicsResponse> {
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
export const listAssistantDeclineTopicsQuery = (
  input: ListAssistantDeclineTopicsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantDeclineTopicsResponse, PortalProblem>({
    queryKey: listAssistantDeclineTopicsKey(input, viewer),
    queryFn: () => listAssistantDeclineTopics(input),
  });
