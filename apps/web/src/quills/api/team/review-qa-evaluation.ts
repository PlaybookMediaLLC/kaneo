import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["evaluations"][
    ":evaluationId"
  ]["review"].$post;
export type ReviewQaEvaluationRequest = InferRequestType<typeof endpoint>;
export type ReviewQaEvaluationResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const reviewQaEvaluationKey = (
  input: ReviewQaEvaluationRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "reviewQaEvaluation",
    input,
  );
export async function reviewQaEvaluation(
  input: ReviewQaEvaluationRequest,
): Promise<ReviewQaEvaluationResponse> {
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
