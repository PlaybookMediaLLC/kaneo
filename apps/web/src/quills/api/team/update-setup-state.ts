import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["settings"]["setup-state"].$patch;
export type UpdateSetupStateRequest = InferRequestType<typeof endpoint>;
export type UpdateSetupStateResponse = InferResponseType<typeof endpoint, 200>;
export const updateSetupStateKey = (
  input: UpdateSetupStateRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "updateSetupState", input);
export async function updateSetupState(
  input: UpdateSetupStateRequest,
): Promise<UpdateSetupStateResponse> {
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
