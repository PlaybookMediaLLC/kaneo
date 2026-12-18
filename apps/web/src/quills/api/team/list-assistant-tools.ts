import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["assistant"]["tools"].$get;
export type ListAssistantToolsRequest = InferRequestType<typeof endpoint>;
export type ListAssistantToolsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listAssistantToolsKey = (
  input: ListAssistantToolsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantTools",
    input,
  );
export async function listAssistantTools(
  input: ListAssistantToolsRequest,
): Promise<ListAssistantToolsResponse> {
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
export const listAssistantToolsQuery = (
  input: ListAssistantToolsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantToolsResponse, PortalProblem>({
    queryKey: listAssistantToolsKey(input, viewer),
    queryFn: () => listAssistantTools(input),
  });
