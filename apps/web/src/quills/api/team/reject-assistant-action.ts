import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["pending-actions"][":actionId"][
    "reject"
  ].$post;
export type RejectAssistantActionRequest = InferRequestType<typeof endpoint>;
export type RejectAssistantActionResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const rejectAssistantActionKey = (
  input: RejectAssistantActionRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "rejectAssistantAction",
    input,
  );
export async function rejectAssistantAction(
  input: RejectAssistantActionRequest,
): Promise<RejectAssistantActionResponse> {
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
