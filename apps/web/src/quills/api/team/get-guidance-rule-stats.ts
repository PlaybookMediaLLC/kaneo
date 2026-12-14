import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["guidance-rules"]["stats"].$get;
export type GetGuidanceRuleStatsRequest = InferRequestType<typeof endpoint>;
export type GetGuidanceRuleStatsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getGuidanceRuleStatsKey = (
  input: GetGuidanceRuleStatsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getGuidanceRuleStats",
    input,
  );
export async function getGuidanceRuleStats(
  input: GetGuidanceRuleStatsRequest,
): Promise<GetGuidanceRuleStatsResponse> {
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
export const getGuidanceRuleStatsQuery = (
  input: GetGuidanceRuleStatsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetGuidanceRuleStatsResponse, PortalProblem>({
    queryKey: getGuidanceRuleStatsKey(input, viewer),
    queryFn: () => getGuidanceRuleStats(input),
  });
