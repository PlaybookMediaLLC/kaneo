import type { InferRequestType, InferResponseType } from "hono/client";
import { queryOptions } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const endpoint = client["quills"][":workspaceId"]["assistant"]["budget"].$get;
export type GetAssistantBudgetRequest = InferRequestType<typeof endpoint>;
export type GetAssistantBudgetResponse = InferResponseType<
  typeof endpoint,
  200
>;
export const getAssistantBudgetKey = (
  input: GetAssistantBudgetRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getAssistantBudget",
    input,
  );
export async function getAssistantBudget(
  input: GetAssistantBudgetRequest,
): Promise<GetAssistantBudgetResponse> {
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
export const getAssistantBudgetQuery = (
  input: GetAssistantBudgetRequest,
  viewer: Viewer,
) =>
  queryOptions<GetAssistantBudgetResponse, PortalProblem>({
    queryKey: getAssistantBudgetKey(input, viewer),
    queryFn: () => getAssistantBudget(input),
  });
