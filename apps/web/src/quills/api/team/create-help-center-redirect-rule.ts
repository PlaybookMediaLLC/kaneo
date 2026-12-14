import type { InferRequestType, InferResponseType } from "hono/client";
import type { Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["redirect-rules"].$post;
export type CreateHelpCenterRedirectRuleRequest = InferRequestType<
  typeof endpoint
>;
export type CreateHelpCenterRedirectRuleResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const createHelpCenterRedirectRuleKey = (
  input: CreateHelpCenterRedirectRuleRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "createHelpCenterRedirectRule",
    input,
  );
export async function createHelpCenterRedirectRule(
  input: CreateHelpCenterRedirectRuleRequest,
): Promise<CreateHelpCenterRedirectRuleResponse> {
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
