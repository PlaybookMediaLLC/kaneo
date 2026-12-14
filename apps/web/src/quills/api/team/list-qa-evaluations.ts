import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["qa"]["evaluations"].$get;
export type ListQaEvaluationsRequest = InferRequestType<typeof endpoint>;
export type ListQaEvaluationsResponse = InferResponseType<typeof endpoint, 200>;
export const listQaEvaluationsKey = (
  input: ListQaEvaluationsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listQaEvaluations",
    input,
  );
export async function listQaEvaluations(
  input: ListQaEvaluationsRequest,
): Promise<ListQaEvaluationsResponse> {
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
export const listQaEvaluationsQuery = (
  input: ListQaEvaluationsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListQaEvaluationsResponse, PortalProblem>({
    queryKey: listQaEvaluationsKey(input, viewer),
    queryFn: () => listQaEvaluations(input),
  });
