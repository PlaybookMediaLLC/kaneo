import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"][":workflowId"][
    "versions"
  ].$get;
export type ListWorkflowVersionsRequest = InferRequestType<typeof endpoint>;
export type ListWorkflowVersionsResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listWorkflowVersionsKey = (
  input: ListWorkflowVersionsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listWorkflowVersions",
    input,
  );
export async function listWorkflowVersions(
  input: ListWorkflowVersionsRequest,
): Promise<ListWorkflowVersionsResponse> {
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
export const listWorkflowVersionsQuery = (
  input: ListWorkflowVersionsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListWorkflowVersionsResponse, PortalProblem>({
    queryKey: listWorkflowVersionsKey(input, viewer),
    queryFn: () => listWorkflowVersions(input),
  });
