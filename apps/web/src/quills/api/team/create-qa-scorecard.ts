import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["scorecards"].$post;
export type CreateQaScorecardRequest = InferRequestType<typeof endpoint>;
export type CreateQaScorecardResponse = InferResponseType<typeof endpoint, 200>;
export const createQaScorecardKey = (
  input: CreateQaScorecardRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createQaScorecard",
    input,
  );
export async function createQaScorecard(
  input: CreateQaScorecardRequest,
): Promise<CreateQaScorecardResponse> {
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
