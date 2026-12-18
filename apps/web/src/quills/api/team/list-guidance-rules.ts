import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint =
  client["quills"][":workspaceId"]["assistant"]["guidance-rules"].$get;
export type ListGuidanceRulesRequest = InferRequestType<typeof endpoint>;
export type ListGuidanceRulesResponse = InferResponseType<typeof endpoint, 200>;
export const listGuidanceRulesKey = (
  input: ListGuidanceRulesRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listGuidanceRules",
    input,
  );
export async function listGuidanceRules(
  input: ListGuidanceRulesRequest,
): Promise<ListGuidanceRulesResponse> {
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
export const listGuidanceRulesQuery = (
  input: ListGuidanceRulesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListGuidanceRulesResponse, PortalProblem>({
    queryKey: listGuidanceRulesKey(input, viewer),
    queryFn: () => listGuidanceRules(input),
  });
