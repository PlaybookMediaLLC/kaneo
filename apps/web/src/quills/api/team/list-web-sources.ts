import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["web-sources"].$get;
export type ListWebSourcesRequest = InferRequestType<typeof endpoint>;
export type ListWebSourcesResponse = InferResponseType<typeof endpoint, 200>;
export const listWebSourcesKey = (
  input: ListWebSourcesRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listWebSources", input);
export async function listWebSources(
  input: ListWebSourcesRequest,
): Promise<ListWebSourcesResponse> {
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
export const listWebSourcesQuery = (
  input: ListWebSourcesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWebSourcesResponse, PortalProblem>({
    queryKey: listWebSourcesKey(input, viewer),
    queryFn: () => listWebSources(input),
  });
