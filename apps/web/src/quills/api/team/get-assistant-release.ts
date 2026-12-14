import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["releases"][":releaseId"].$get;
export type GetAssistantReleaseRequest = InferRequestType<typeof endpoint>;
export type GetAssistantReleaseResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getAssistantReleaseKey = (
  input: GetAssistantReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getAssistantRelease",
    input,
  );
export async function getAssistantRelease(
  input: GetAssistantReleaseRequest,
): Promise<GetAssistantReleaseResponse> {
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
export const getAssistantReleaseQuery = (
  input: GetAssistantReleaseRequest,
  viewer: Viewer,
) =>
  queryOptions<GetAssistantReleaseResponse, PortalProblem>({
    queryKey: getAssistantReleaseKey(input, viewer),
    queryFn: () => getAssistantRelease(input),
  });
