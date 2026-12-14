import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"][":workflowId"]
    .$get;
export type GetWorkflowRequest = InferRequestType<typeof endpoint>;
export type GetWorkflowResponse = InferResponseType<typeof endpoint, 200>;
export const getWorkflowKey = (input: GetWorkflowRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getWorkflow", input);
export async function getWorkflow(
  input: GetWorkflowRequest,
): Promise<GetWorkflowResponse> {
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
export const getWorkflowQuery = (input: GetWorkflowRequest, viewer: Viewer) =>
  queryOptions<GetWorkflowResponse, PortalProblem>({
    queryKey: getWorkflowKey(input, viewer),
    queryFn: () => getWorkflow(input),
  });
