import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"][":workflowId"][
    "preview"
  ].$get;
export type PreviewWorkflowRequest = InferRequestType<typeof endpoint>;
export type PreviewWorkflowResponse = InferResponseType<typeof endpoint, 200>;
export const previewWorkflowKey = (
  input: PreviewWorkflowRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "previewWorkflow", input);
export async function previewWorkflow(
  input: PreviewWorkflowRequest,
): Promise<PreviewWorkflowResponse> {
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
export const previewWorkflowQuery = (
  input: PreviewWorkflowRequest,
  viewer: Viewer,
) =>
  queryOptions<PreviewWorkflowResponse, PortalProblem>({
    queryKey: previewWorkflowKey(input, viewer),
    queryFn: () => previewWorkflow(input),
  });
