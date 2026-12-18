import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["releases"][":releaseId"][
    "rollback"
  ].$post;
export type RollbackAssistantReleaseRequest = InferRequestType<typeof endpoint>;
export type RollbackAssistantReleaseResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const rollbackAssistantReleaseKey = (
  input: RollbackAssistantReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "rollbackAssistantRelease",
    input,
  );
export async function rollbackAssistantRelease(
  input: RollbackAssistantReleaseRequest,
): Promise<RollbackAssistantReleaseResponse> {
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
