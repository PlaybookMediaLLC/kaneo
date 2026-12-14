import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["articles"][":articleId"][
    "mark-reviewed"
  ].$post;
export type MarkHelpCenterArticleReviewedRequest = InferRequestType<
  typeof endpoint
>;
export type MarkHelpCenterArticleReviewedResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const markHelpCenterArticleReviewedKey = (
  input: MarkHelpCenterArticleReviewedRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "markHelpCenterArticleReviewed",
    input,
  );
export async function markHelpCenterArticleReviewed(
  input: MarkHelpCenterArticleReviewedRequest,
): Promise<MarkHelpCenterArticleReviewedResponse> {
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
