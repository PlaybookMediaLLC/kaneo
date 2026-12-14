import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"][":workflowId"]
    .$patch;
export type UpdateWorkflowRequest = InferRequestType<typeof endpoint>;
export type UpdateWorkflowResponse = InferResponseType<typeof endpoint, 200>;
export const updateWorkflowKey = (
  input: UpdateWorkflowRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "updateWorkflow", input);
export async function updateWorkflow(
  input: UpdateWorkflowRequest,
): Promise<UpdateWorkflowResponse> {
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
