import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"][":workflowId"][
    "runs"
  ].$get;
export type ListWorkflowRunsRequest = InferRequestType<typeof endpoint>;
export type ListWorkflowRunsResponse = InferResponseType<typeof endpoint, 200>;
export const listWorkflowRunsKey = (
  input: ListWorkflowRunsRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listWorkflowRuns", input);
export async function listWorkflowRuns(
  input: ListWorkflowRunsRequest,
): Promise<ListWorkflowRunsResponse> {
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
export const listWorkflowRunsQuery = (
  input: ListWorkflowRunsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWorkflowRunsResponse, PortalProblem>({
    queryKey: listWorkflowRunsKey(input, viewer),
    queryFn: () => listWorkflowRuns(input),
  });
