import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["guidance-rules"][":ruleId"]
    .$patch;
export type UpdateGuidanceRuleRequest = InferRequestType<typeof endpoint>;
export type UpdateGuidanceRuleResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const updateGuidanceRuleKey = (
  input: UpdateGuidanceRuleRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "updateGuidanceRule",
    input,
  );
export async function updateGuidanceRule(
  input: UpdateGuidanceRuleRequest,
): Promise<UpdateGuidanceRuleResponse> {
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
