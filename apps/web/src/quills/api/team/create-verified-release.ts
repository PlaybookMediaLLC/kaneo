import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["releases"]["verify"].$post;
export type CreateVerifiedReleaseRequest = InferRequestType<typeof endpoint>;
export type CreateVerifiedReleaseResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createVerifiedReleaseKey = (
  input: CreateVerifiedReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createVerifiedRelease",
    input,
  );
export async function createVerifiedRelease(
  input: CreateVerifiedReleaseRequest,
): Promise<CreateVerifiedReleaseResponse> {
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
