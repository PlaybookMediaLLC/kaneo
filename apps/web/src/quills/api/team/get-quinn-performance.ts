import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["analytics"]["performance"]
    .$get;
export type GetQuinnPerformanceRequest = InferRequestType<typeof endpoint>;
export type GetQuinnPerformanceResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getQuinnPerformanceKey = (
  input: GetQuinnPerformanceRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getQuinnPerformance",
    input,
  );
export async function getQuinnPerformance(
  input: GetQuinnPerformanceRequest,
): Promise<GetQuinnPerformanceResponse> {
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
export const getQuinnPerformanceQuery = (
  input: GetQuinnPerformanceRequest,
  viewer: Viewer,
) =>
  queryOptions<GetQuinnPerformanceResponse, PortalProblem>({
    queryKey: getQuinnPerformanceKey(input, viewer),
    queryFn: () => getQuinnPerformance(input),
  });
