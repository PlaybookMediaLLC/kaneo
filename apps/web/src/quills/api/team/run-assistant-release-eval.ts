import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["releases"][":releaseId"][
    "eval"
  ].$post;
export type RunAssistantReleaseEvalRequest = InferRequestType<typeof endpoint>;
export type RunAssistantReleaseEvalResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const runAssistantReleaseEvalKey = (
  input: RunAssistantReleaseEvalRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "runAssistantReleaseEval",
    input,
  );
export async function runAssistantReleaseEval(
  input: RunAssistantReleaseEvalRequest,
): Promise<RunAssistantReleaseEvalResponse> {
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
