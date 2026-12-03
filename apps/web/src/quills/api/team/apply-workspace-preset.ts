import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["settings"]["preset"].$post;
export type ApplyWorkspacePresetRequest = InferRequestType<typeof endpoint>;
export type ApplyWorkspacePresetResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const applyWorkspacePresetKey = (
  input: ApplyWorkspacePresetRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "applyWorkspacePreset",
    input,
  );
export async function applyWorkspacePreset(
  input: ApplyWorkspacePresetRequest,
): Promise<ApplyWorkspacePresetResponse> {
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
