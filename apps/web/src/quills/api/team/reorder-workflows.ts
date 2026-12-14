import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"]["order"].$put;
export type ReorderWorkflowsRequest = InferRequestType<typeof endpoint>;
export type ReorderWorkflowsResponse = InferResponseType<typeof endpoint, 200>;
export const reorderWorkflowsKey = (
  input: ReorderWorkflowsRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "reorderWorkflows", input);
export async function reorderWorkflows(
  input: ReorderWorkflowsRequest,
): Promise<ReorderWorkflowsResponse> {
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
