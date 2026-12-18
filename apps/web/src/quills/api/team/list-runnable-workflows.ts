import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["runnable-workflows"].$get;
export type ListRunnableWorkflowsRequest = InferRequestType<typeof endpoint>;
export type ListRunnableWorkflowsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listRunnableWorkflowsKey = (
  input: ListRunnableWorkflowsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listRunnableWorkflows",
    input,
  );
export async function listRunnableWorkflows(
  input: ListRunnableWorkflowsRequest,
): Promise<ListRunnableWorkflowsResponse> {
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
export const listRunnableWorkflowsQuery = (
  input: ListRunnableWorkflowsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListRunnableWorkflowsResponse, PortalProblem>({
    queryKey: listRunnableWorkflowsKey(input, viewer),
    queryFn: () => listRunnableWorkflows(input),
  });
