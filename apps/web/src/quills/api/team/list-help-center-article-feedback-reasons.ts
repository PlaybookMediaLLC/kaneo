import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"][
    "feedback-reasons"
  ].$get;
export type ListHelpCenterArticleFeedbackReasonsRequest = InferRequestType<
  typeof endpoint
>;
export type ListHelpCenterArticleFeedbackReasonsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterArticleFeedbackReasonsKey = (
  input: ListHelpCenterArticleFeedbackReasonsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterArticleFeedbackReasons",
    input,
  );
export async function listHelpCenterArticleFeedbackReasons(
  input: ListHelpCenterArticleFeedbackReasonsRequest,
): Promise<ListHelpCenterArticleFeedbackReasonsResponse> {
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
export const listHelpCenterArticleFeedbackReasonsQuery = (
  input: ListHelpCenterArticleFeedbackReasonsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterArticleFeedbackReasonsResponse, PortalProblem>({
    queryKey: listHelpCenterArticleFeedbackReasonsKey(input, viewer),
    queryFn: () => listHelpCenterArticleFeedbackReasons(input),
  });
