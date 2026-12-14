import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["releases"][":releaseId"][
    "diff"
  ].$get;
export type DiffAssistantReleaseRequest = InferRequestType<typeof endpoint>;
export type DiffAssistantReleaseResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const diffAssistantReleaseKey = (
  input: DiffAssistantReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "diffAssistantRelease",
    input,
  );
export async function diffAssistantRelease(
  input: DiffAssistantReleaseRequest,
): Promise<DiffAssistantReleaseResponse> {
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
export const diffAssistantReleaseQuery = (
  input: DiffAssistantReleaseRequest,
  viewer: Viewer,
) =>
  queryOptions<DiffAssistantReleaseResponse, PortalProblem>({
    queryKey: diffAssistantReleaseKey(input, viewer),
    queryFn: () => diffAssistantRelease(input),
  });
