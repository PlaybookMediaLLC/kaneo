import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["releases"][":releaseId"]["approve"].$post;
export type ApproveVerifiedReleaseRequest = InferRequestType<typeof endpoint>;
export type ApproveVerifiedReleaseResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const approveVerifiedReleaseKey = (
  input: ApproveVerifiedReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "approveVerifiedRelease",
    input,
  );
export async function approveVerifiedRelease(
  input: ApproveVerifiedReleaseRequest,
): Promise<ApproveVerifiedReleaseResponse> {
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
