import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["operator"]["threads"].$get;
export type ListOperatorThreadsRequest = InferRequestType<typeof endpoint>;
export type ListOperatorThreadsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listOperatorThreadsKey = (
  input: ListOperatorThreadsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listOperatorThreads",
    input,
  );
export async function listOperatorThreads(
  input: ListOperatorThreadsRequest,
): Promise<ListOperatorThreadsResponse> {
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
export const listOperatorThreadsQuery = (
  input: ListOperatorThreadsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListOperatorThreadsResponse, PortalProblem>({
    queryKey: listOperatorThreadsKey(input, viewer),
    queryFn: () => listOperatorThreads(input),
  });
