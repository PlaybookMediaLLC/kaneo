import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["scorecards"].$get;
export type ListQaScorecardsRequest = InferRequestType<typeof endpoint>;
export type ListQaScorecardsResponse = InferResponseType<typeof endpoint, 200>;
export const listQaScorecardsKey = (
  input: ListQaScorecardsRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listQaScorecards", input);
export async function listQaScorecards(
  input: ListQaScorecardsRequest,
): Promise<ListQaScorecardsResponse> {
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
export const listQaScorecardsQuery = (
  input: ListQaScorecardsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListQaScorecardsResponse, PortalProblem>({
    queryKey: listQaScorecardsKey(input, viewer),
    queryFn: () => listQaScorecards(input),
  });
