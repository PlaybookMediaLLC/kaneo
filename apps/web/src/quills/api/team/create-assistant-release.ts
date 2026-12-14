import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["releases"].$post;
export type CreateAssistantReleaseRequest = InferRequestType<typeof endpoint>;
export type CreateAssistantReleaseResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createAssistantReleaseKey = (
  input: CreateAssistantReleaseRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createAssistantRelease",
    input,
  );
export async function createAssistantRelease(
  input: CreateAssistantReleaseRequest,
): Promise<CreateAssistantReleaseResponse> {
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
