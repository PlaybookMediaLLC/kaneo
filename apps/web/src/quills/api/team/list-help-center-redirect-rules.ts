import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["help-center"]["redirect-rules"].$get;
export type ListHelpCenterRedirectRulesRequest = InferRequestType<
  typeof endpoint
>;
export type ListHelpCenterRedirectRulesResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const listHelpCenterRedirectRulesKey = (
  input: ListHelpCenterRedirectRulesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listHelpCenterRedirectRules",
    input,
  );
export async function listHelpCenterRedirectRules(
  input: ListHelpCenterRedirectRulesRequest,
): Promise<ListHelpCenterRedirectRulesResponse> {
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
export const listHelpCenterRedirectRulesQuery = (
  input: ListHelpCenterRedirectRulesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListHelpCenterRedirectRulesResponse, PortalProblem>({
    queryKey: listHelpCenterRedirectRulesKey(input, viewer),
    queryFn: () => listHelpCenterRedirectRules(input),
  });
