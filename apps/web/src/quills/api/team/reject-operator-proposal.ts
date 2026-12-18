import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["operator"]["proposals"][
    ":proposalId"
  ]["reject"].$post;
export type RejectOperatorProposalRequest = InferRequestType<typeof endpoint>;
export type RejectOperatorProposalResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const rejectOperatorProposalKey = (
  input: RejectOperatorProposalRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "rejectOperatorProposal",
    input,
  );
export async function rejectOperatorProposal(
  input: RejectOperatorProposalRequest,
): Promise<RejectOperatorProposalResponse> {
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
