import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["eval-runs"].$post;
export type RunAssistantEvalRequest = InferRequestType<typeof endpoint>;
export type RunAssistantEvalResponse = InferResponseType<typeof endpoint, 200>;
export const runAssistantEvalKey = (
  input: RunAssistantEvalRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "runAssistantEval", input);
export async function runAssistantEval(
  input: RunAssistantEvalRequest,
): Promise<RunAssistantEvalResponse> {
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
