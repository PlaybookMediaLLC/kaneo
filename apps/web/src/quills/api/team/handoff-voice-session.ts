import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["channels"]["voice"]["sessions"][
    ":sessionId"
  ]["handoff"].$post;
export type HandoffVoiceSessionRequest = InferRequestType<typeof endpoint>;
export type HandoffVoiceSessionResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const handoffVoiceSessionKey = (
  input: HandoffVoiceSessionRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "handoffVoiceSession",
    input,
  );
export async function handoffVoiceSession(
  input: HandoffVoiceSessionRequest,
): Promise<HandoffVoiceSessionResponse> {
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
