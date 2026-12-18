import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["search-insights"].$get;
export type GetHelpCenterSearchInsightsRequest = InferRequestType<
  typeof endpoint
>;
export type GetHelpCenterSearchInsightsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getHelpCenterSearchInsightsKey = (
  input: GetHelpCenterSearchInsightsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getHelpCenterSearchInsights",
    input,
  );
export async function getHelpCenterSearchInsights(
  input: GetHelpCenterSearchInsightsRequest,
): Promise<GetHelpCenterSearchInsightsResponse> {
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
export const getHelpCenterSearchInsightsQuery = (
  input: GetHelpCenterSearchInsightsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetHelpCenterSearchInsightsResponse, PortalProblem>({
    queryKey: getHelpCenterSearchInsightsKey(input, viewer),
    queryFn: () => getHelpCenterSearchInsights(input),
  });
