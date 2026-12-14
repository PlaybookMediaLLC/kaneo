import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["status"]["summary"].$get;
export type GetStatusSummaryRequest = InferRequestType<typeof endpoint>;
export type GetStatusSummaryResponse = InferResponseType<typeof endpoint, 200>;
export const getStatusSummaryKey = (
  input: GetStatusSummaryRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getStatusSummary", input);
export async function getStatusSummary(
  input: GetStatusSummaryRequest,
): Promise<GetStatusSummaryResponse> {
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
export const getStatusSummaryQuery = (
  input: GetStatusSummaryRequest,
  viewer: Viewer,
) =>
  queryOptions<GetStatusSummaryResponse, PortalProblem>({
    queryKey: getStatusSummaryKey(input, viewer),
    queryFn: () => getStatusSummary(input),
  });
