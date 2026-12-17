import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["ticket-stage-labels"].$put;
export type SetTicketStageLabelsRequest = InferRequestType<typeof endpoint>;
export type SetTicketStageLabelsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const setTicketStageLabelsKey = (
  input: SetTicketStageLabelsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "setTicketStageLabels",
    input,
  );
export async function setTicketStageLabels(
  input: SetTicketStageLabelsRequest,
): Promise<SetTicketStageLabelsResponse> {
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
