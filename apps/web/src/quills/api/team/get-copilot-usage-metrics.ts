import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["analytics"]["copilot"].$get;
export type GetCopilotUsageMetricsRequest = InferRequestType<typeof endpoint>;
export type GetCopilotUsageMetricsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getCopilotUsageMetricsKey = (
  input: GetCopilotUsageMetricsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getCopilotUsageMetrics",
    input,
  );
export async function getCopilotUsageMetrics(
  input: GetCopilotUsageMetricsRequest,
): Promise<GetCopilotUsageMetricsResponse> {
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
export const getCopilotUsageMetricsQuery = (
  input: GetCopilotUsageMetricsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetCopilotUsageMetricsResponse, PortalProblem>({
    queryKey: getCopilotUsageMetricsKey(input, viewer),
    queryFn: () => getCopilotUsageMetrics(input),
  });
