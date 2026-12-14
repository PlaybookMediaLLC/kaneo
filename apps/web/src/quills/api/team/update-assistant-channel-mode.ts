import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["channels"].$patch;
export type UpdateAssistantChannelModeRequest = InferRequestType<
  typeof endpoint
>;
export type UpdateAssistantChannelModeResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const updateAssistantChannelModeKey = (
  input: UpdateAssistantChannelModeRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateAssistantChannelMode",
    input,
  );
export async function updateAssistantChannelMode(
  input: UpdateAssistantChannelModeRequest,
): Promise<UpdateAssistantChannelModeResponse> {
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
