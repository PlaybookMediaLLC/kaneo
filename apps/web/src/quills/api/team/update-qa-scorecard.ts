import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["scorecards"][
    ":scorecardId"
  ].$patch;
export type UpdateQaScorecardRequest = InferRequestType<typeof endpoint>;
export type UpdateQaScorecardResponse = InferResponseType<typeof endpoint, 200>;
export const updateQaScorecardKey = (
  input: UpdateQaScorecardRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateQaScorecard",
    input,
  );
export async function updateQaScorecard(
  input: UpdateQaScorecardRequest,
): Promise<UpdateQaScorecardResponse> {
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
