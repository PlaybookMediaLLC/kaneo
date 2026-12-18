import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["channels"]["voice"]["webrtc-token"].$post;
export type CreateVoiceWebrtcTokenRequest = InferRequestType<typeof endpoint>;
export type CreateVoiceWebrtcTokenResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createVoiceWebrtcTokenKey = (
  input: CreateVoiceWebrtcTokenRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createVoiceWebrtcToken",
    input,
  );
export async function createVoiceWebrtcToken(
  input: CreateVoiceWebrtcTokenRequest,
): Promise<CreateVoiceWebrtcTokenResponse> {
  try {
    const response = await endpoint(input);
    if (!response.ok) throw await toPortalProblem(response, "teammate", true);
    return response.json();
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}
