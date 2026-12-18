import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["releases"][":releaseId"][
    "promote"
  ].$post;
export type PromoteAssistantReleaseRequest = InferRequestType<typeof endpoint>;
export type PromoteAssistantReleaseResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const promoteAssistantReleaseKey = (
  input: PromoteAssistantReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "promoteAssistantRelease",
    input,
  );
export async function promoteAssistantRelease(
  input: PromoteAssistantReleaseRequest,
): Promise<PromoteAssistantReleaseResponse> {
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
