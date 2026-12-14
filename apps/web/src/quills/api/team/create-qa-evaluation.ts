import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["evaluations"].$post;
export type CreateQaEvaluationRequest = InferRequestType<typeof endpoint>;
export type CreateQaEvaluationResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createQaEvaluationKey = (
  input: CreateQaEvaluationRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createQaEvaluation",
    input,
  );
export async function createQaEvaluation(
  input: CreateQaEvaluationRequest,
): Promise<CreateQaEvaluationResponse> {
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
