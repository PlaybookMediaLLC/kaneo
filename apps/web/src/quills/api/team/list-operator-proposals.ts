import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["operator"]["proposals"].$get;
export type ListOperatorProposalsRequest = InferRequestType<typeof endpoint>;
export type ListOperatorProposalsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listOperatorProposalsKey = (
  input: ListOperatorProposalsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listOperatorProposals",
    input,
  );
export async function listOperatorProposals(
  input: ListOperatorProposalsRequest,
): Promise<ListOperatorProposalsResponse> {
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
export const listOperatorProposalsQuery = (
  input: ListOperatorProposalsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListOperatorProposalsResponse, PortalProblem>({
    queryKey: listOperatorProposalsKey(input, viewer),
    queryFn: () => listOperatorProposals(input),
  });
