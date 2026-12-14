import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant-drafts"][":draftId"]["dismiss"]
    .$post;
export type DismissAssistantDraftRequest = InferRequestType<typeof endpoint>;
export type DismissAssistantDraftResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const dismissAssistantDraftKey = (
  input: DismissAssistantDraftRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "dismissAssistantDraft",
    input,
  );
export async function dismissAssistantDraft(
  input: DismissAssistantDraftRequest,
): Promise<DismissAssistantDraftResponse> {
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
