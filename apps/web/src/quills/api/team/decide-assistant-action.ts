import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["pending-actions"][":actionId"][
    "decision"
  ].$post;
export type DecideAssistantActionRequest = InferRequestType<typeof endpoint>;
export type DecideAssistantActionResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const decideAssistantActionKey = (
  input: DecideAssistantActionRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "decideAssistantAction",
    input,
  );
export async function decideAssistantAction(
  input: DecideAssistantActionRequest,
): Promise<DecideAssistantActionResponse> {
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
