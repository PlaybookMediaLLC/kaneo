import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["redirect-rules"][":ruleId"]
    .$delete;
export type DeleteHelpCenterRedirectRuleRequest = InferRequestType<
  typeof endpoint
>;
export type DeleteHelpCenterRedirectRuleResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const deleteHelpCenterRedirectRuleKey = (
  input: DeleteHelpCenterRedirectRuleRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "deleteHelpCenterRedirectRule",
    input,
  );
export async function deleteHelpCenterRedirectRule(
  input: DeleteHelpCenterRedirectRuleRequest,
): Promise<DeleteHelpCenterRedirectRuleResponse> {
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
