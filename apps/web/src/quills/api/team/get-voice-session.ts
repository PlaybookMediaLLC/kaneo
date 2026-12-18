import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["channels"]["voice"]["sessions"][
    ":sessionId"
  ].$get;
export type GetVoiceSessionRequest = InferRequestType<typeof endpoint>;
export type GetVoiceSessionResponse = InferResponseType<typeof endpoint, 200>;
export const getVoiceSessionKey = (
  input: GetVoiceSessionRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getVoiceSession", input);
export async function getVoiceSession(
  input: GetVoiceSessionRequest,
): Promise<GetVoiceSessionResponse> {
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
export const getVoiceSessionQuery = (
  input: GetVoiceSessionRequest,
  viewer: Viewer,
) =>
  queryOptions<GetVoiceSessionResponse, PortalProblem>({
    queryKey: getVoiceSessionKey(input, viewer),
    queryFn: () => getVoiceSession(input),
  });
