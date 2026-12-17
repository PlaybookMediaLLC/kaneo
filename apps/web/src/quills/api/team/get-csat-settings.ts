import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["support"]["csat-settings"].$get;
export type GetCsatSettingsRequest = InferRequestType<typeof endpoint>;
export type GetCsatSettingsResponse = InferResponseType<typeof endpoint, 200>;
export const getCsatSettingsKey = (
  input: GetCsatSettingsRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getCsatSettings", input);
export async function getCsatSettings(
  input: GetCsatSettingsRequest,
): Promise<GetCsatSettingsResponse> {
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
export const getCsatSettingsQuery = (
  input: GetCsatSettingsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetCsatSettingsResponse, PortalProblem>({
    queryKey: getCsatSettingsKey(input, viewer),
    queryFn: () => getCsatSettings(input),
  });
