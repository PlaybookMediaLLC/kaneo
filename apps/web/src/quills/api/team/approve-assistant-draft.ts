import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant-drafts"][":draftId"]["approve"]
    .$post;
export type ApproveAssistantDraftRequest = InferRequestType<typeof endpoint>;
export type ApproveAssistantDraftResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const approveAssistantDraftKey = (
  input: ApproveAssistantDraftRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "approveAssistantDraft",
    input,
  );
export async function approveAssistantDraft(
  input: ApproveAssistantDraftRequest,
): Promise<ApproveAssistantDraftResponse> {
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
