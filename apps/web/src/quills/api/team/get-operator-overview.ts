import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["operator"]["overview"].$get;
export type GetOperatorOverviewRequest = InferRequestType<typeof endpoint>;
export type GetOperatorOverviewResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getOperatorOverviewKey = (
  input: GetOperatorOverviewRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getOperatorOverview",
    input,
  );
export async function getOperatorOverview(
  input: GetOperatorOverviewRequest,
): Promise<GetOperatorOverviewResponse> {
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
export const getOperatorOverviewQuery = (
  input: GetOperatorOverviewRequest,
  viewer: Viewer,
) =>
  queryOptions<GetOperatorOverviewResponse, PortalProblem>({
    queryKey: getOperatorOverviewKey(input, viewer),
    queryFn: () => getOperatorOverview(input),
  });
