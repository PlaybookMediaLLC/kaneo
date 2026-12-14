import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["channels"]["voice"]["config"].$get;
export type GetVoiceConfigRequest = InferRequestType<typeof endpoint>;
export type GetVoiceConfigResponse = InferResponseType<typeof endpoint, 200>;
export const getVoiceConfigKey = (
  input: GetVoiceConfigRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getVoiceConfig", input);
export async function getVoiceConfig(
  input: GetVoiceConfigRequest,
): Promise<GetVoiceConfigResponse> {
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
export const getVoiceConfigQuery = (
  input: GetVoiceConfigRequest,
  viewer: Viewer,
) =>
  queryOptions<GetVoiceConfigResponse, PortalProblem>({
    queryKey: getVoiceConfigKey(input, viewer),
    queryFn: () => getVoiceConfig(input),
  });
