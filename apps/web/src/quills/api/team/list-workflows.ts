import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"].$get;
export type ListWorkflowsRequest = InferRequestType<typeof endpoint>;
export type ListWorkflowsResponse = InferResponseType<typeof endpoint, 200>;
export const listWorkflowsKey = (input: ListWorkflowsRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listWorkflows", input);
export async function listWorkflows(
  input: ListWorkflowsRequest,
): Promise<ListWorkflowsResponse> {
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
export const listWorkflowsQuery = (
  input: ListWorkflowsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWorkflowsResponse, PortalProblem>({
    queryKey: listWorkflowsKey(input, viewer),
    queryFn: () => listWorkflows(input),
  });
