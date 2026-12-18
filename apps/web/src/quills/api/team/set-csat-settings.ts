import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["support"]["csat-settings"].$put;
export type SetCsatSettingsRequest = InferRequestType<typeof endpoint>;
export type SetCsatSettingsResponse = InferResponseType<typeof endpoint, 200>;
export const setCsatSettingsKey = (
  input: SetCsatSettingsRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "setCsatSettings", input);
export async function setCsatSettings(
  input: SetCsatSettingsRequest,
): Promise<SetCsatSettingsResponse> {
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
