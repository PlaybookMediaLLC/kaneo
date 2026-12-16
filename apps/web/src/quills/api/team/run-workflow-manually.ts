import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["automation"]["workflows"][":workflowId"][
    "run"
  ].$post;
export type RunWorkflowManuallyRequest = InferRequestType<typeof endpoint>;
export type RunWorkflowManuallyResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const runWorkflowManuallyKey = (
  input: RunWorkflowManuallyRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "runWorkflowManually",
    input,
  );
export async function runWorkflowManually(
  input: RunWorkflowManuallyRequest,
): Promise<RunWorkflowManuallyResponse> {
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
