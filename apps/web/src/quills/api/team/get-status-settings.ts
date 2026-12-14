import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["status"]["settings"].$get;
export type GetStatusSettingsRequest = InferRequestType<typeof endpoint>;
export type GetStatusSettingsResponse = InferResponseType<typeof endpoint, 200>;
export const getStatusSettingsKey = (
  input: GetStatusSettingsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getStatusSettings",
    input,
  );
export async function getStatusSettings(
  input: GetStatusSettingsRequest,
): Promise<GetStatusSettingsResponse> {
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
export const getStatusSettingsQuery = (
  input: GetStatusSettingsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetStatusSettingsResponse, PortalProblem>({
    queryKey: getStatusSettingsKey(input, viewer),
    queryFn: () => getStatusSettings(input),
  });
