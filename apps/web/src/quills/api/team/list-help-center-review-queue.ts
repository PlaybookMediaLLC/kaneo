import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["review-queue"].$get;
export type ListHelpCenterReviewQueueRequest = InferRequestType<
  typeof endpoint
>;
export type ListHelpCenterReviewQueueResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterReviewQueueKey = (
  input: ListHelpCenterReviewQueueRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterReviewQueue",
    input,
  );
export async function listHelpCenterReviewQueue(
  input: ListHelpCenterReviewQueueRequest,
): Promise<ListHelpCenterReviewQueueResponse> {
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
export const listHelpCenterReviewQueueQuery = (
  input: ListHelpCenterReviewQueueRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterReviewQueueResponse, PortalProblem>({
    queryKey: listHelpCenterReviewQueueKey(input, viewer),
    queryFn: () => listHelpCenterReviewQueue(input),
  });
