import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["releases"][":releaseId"].$get;
export type GetVerifiedReleaseRequest = InferRequestType<typeof endpoint>;
export type GetVerifiedReleaseResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getVerifiedReleaseKey = (
  input: GetVerifiedReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getVerifiedRelease",
    input,
  );
export async function getVerifiedRelease(
  input: GetVerifiedReleaseRequest,
): Promise<GetVerifiedReleaseResponse> {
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
export const getVerifiedReleaseQuery = (
  input: GetVerifiedReleaseRequest,
  viewer: Viewer,
) =>
  queryOptions<GetVerifiedReleaseResponse, PortalProblem>({
    queryKey: getVerifiedReleaseKey(input, viewer),
    queryFn: () => getVerifiedRelease(input),
  });
