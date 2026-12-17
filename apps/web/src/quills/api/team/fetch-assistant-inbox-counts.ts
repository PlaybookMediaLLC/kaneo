import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["inbox"]["assistant-counts"].$get;
export type FetchAssistantInboxCountsRequest = InferRequestType<
  typeof endpoint
>;
export type FetchAssistantInboxCountsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const fetchAssistantInboxCountsKey = (
  input: FetchAssistantInboxCountsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "fetchAssistantInboxCounts",
    input,
  );
export async function fetchAssistantInboxCounts(
  input: FetchAssistantInboxCountsRequest,
): Promise<FetchAssistantInboxCountsResponse> {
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
export const fetchAssistantInboxCountsQuery = (
  input: FetchAssistantInboxCountsRequest,
  viewer: Viewer,
) =>
  queryOptions<FetchAssistantInboxCountsResponse, PortalProblem>({
    queryKey: fetchAssistantInboxCountsKey(input, viewer),
    queryFn: () => fetchAssistantInboxCounts(input),
  });
