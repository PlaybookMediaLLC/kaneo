import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["guidance-rules"].$post;
export type CreateGuidanceRuleRequest = InferRequestType<typeof endpoint>;
export type CreateGuidanceRuleResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createGuidanceRuleKey = (
  input: CreateGuidanceRuleRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createGuidanceRule",
    input,
  );
export async function createGuidanceRule(
  input: CreateGuidanceRuleRequest,
): Promise<CreateGuidanceRuleResponse> {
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
