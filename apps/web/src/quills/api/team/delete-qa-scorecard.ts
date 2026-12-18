import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["scorecards"][
    ":scorecardId"
  ].$delete;
export type DeleteQaScorecardRequest = InferRequestType<typeof endpoint>;
export type DeleteQaScorecardResponse = InferResponseType<typeof endpoint, 200>;
export const deleteQaScorecardKey = (
  input: DeleteQaScorecardRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteQaScorecard",
    input,
  );
export async function deleteQaScorecard(
  input: DeleteQaScorecardRequest,
): Promise<DeleteQaScorecardResponse> {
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
