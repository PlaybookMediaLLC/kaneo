import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["pending-actions"][":actionId"][
    "approve"
  ].$post;
export type ApproveAssistantActionRequest = InferRequestType<typeof endpoint>;
export type ApproveAssistantActionResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const approveAssistantActionKey = (
  input: ApproveAssistantActionRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "approveAssistantAction",
    input,
  );
export async function approveAssistantAction(
  input: ApproveAssistantActionRequest,
): Promise<ApproveAssistantActionResponse> {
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
