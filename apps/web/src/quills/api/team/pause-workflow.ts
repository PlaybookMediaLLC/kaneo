import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"][":workflowId"][
    "pause"
  ].$post;
export type PauseWorkflowRequest = InferRequestType<typeof endpoint>;
export type PauseWorkflowResponse = InferResponseType<typeof endpoint, 200>;
export const pauseWorkflowKey = (input: PauseWorkflowRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "pauseWorkflow", input);
export async function pauseWorkflow(
  input: PauseWorkflowRequest,
): Promise<PauseWorkflowResponse> {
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
