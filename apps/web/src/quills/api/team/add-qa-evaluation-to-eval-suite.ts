import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["evaluations"][
    ":evaluationId"
  ]["add-to-eval"].$post;
export type AddQaEvaluationToEvalSuiteRequest = InferRequestType<
  typeof endpoint
>;
export type AddQaEvaluationToEvalSuiteResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const addQaEvaluationToEvalSuiteKey = (
  input: AddQaEvaluationToEvalSuiteRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "addQaEvaluationToEvalSuite",
    input,
  );
export async function addQaEvaluationToEvalSuite(
  input: AddQaEvaluationToEvalSuiteRequest,
): Promise<AddQaEvaluationToEvalSuiteResponse> {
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
