import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["assistant"]["releases"].$get;
export type ListAssistantReleasesRequest = InferRequestType<typeof endpoint>;
export type ListAssistantReleasesResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listAssistantReleasesKey = (
  input: ListAssistantReleasesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listAssistantReleases",
    input,
  );
export async function listAssistantReleases(
  input: ListAssistantReleasesRequest,
): Promise<ListAssistantReleasesResponse> {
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
export const listAssistantReleasesQuery = (
  input: ListAssistantReleasesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListAssistantReleasesResponse, PortalProblem>({
    queryKey: listAssistantReleasesKey(input, viewer),
    queryFn: () => listAssistantReleases(input),
  });
