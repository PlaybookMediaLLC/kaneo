import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["metrics"].$get;
export type GetQaMetricsRequest = InferRequestType<typeof endpoint>;
export type GetQaMetricsResponse = InferResponseType<typeof endpoint, 200>;
export const getQaMetricsKey = (input: GetQaMetricsRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getQaMetrics", input);
export async function getQaMetrics(
  input: GetQaMetricsRequest,
): Promise<GetQaMetricsResponse> {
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
export const getQaMetricsQuery = (input: GetQaMetricsRequest, viewer: Viewer) =>
  queryOptions<GetQaMetricsResponse, PortalProblem>({
    queryKey: getQaMetricsKey(input, viewer),
    queryFn: () => getQaMetrics(input),
  });
