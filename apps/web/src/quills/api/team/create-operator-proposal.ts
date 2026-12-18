import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["operator"]["proposals"].$post;
export type CreateOperatorProposalRequest = InferRequestType<typeof endpoint>;
export type CreateOperatorProposalResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createOperatorProposalKey = (
  input: CreateOperatorProposalRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createOperatorProposal",
    input,
  );
export async function createOperatorProposal(
  input: CreateOperatorProposalRequest,
): Promise<CreateOperatorProposalResponse> {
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
