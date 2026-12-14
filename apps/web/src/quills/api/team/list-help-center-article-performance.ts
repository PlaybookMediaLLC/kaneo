import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["analytics"]["articles"].$get;
export type ListHelpCenterArticlePerformanceRequest = InferRequestType<
  typeof endpoint
>;
export type ListHelpCenterArticlePerformanceResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterArticlePerformanceKey = (
  input: ListHelpCenterArticlePerformanceRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterArticlePerformance",
    input,
  );
export async function listHelpCenterArticlePerformance(
  input: ListHelpCenterArticlePerformanceRequest,
): Promise<ListHelpCenterArticlePerformanceResponse> {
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
export const listHelpCenterArticlePerformanceQuery = (
  input: ListHelpCenterArticlePerformanceRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterArticlePerformanceResponse, PortalProblem>({
    queryKey: listHelpCenterArticlePerformanceKey(input, viewer),
    queryFn: () => listHelpCenterArticlePerformance(input),
  });
