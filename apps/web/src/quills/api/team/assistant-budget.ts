import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toDetailedTeammateProblem } from "../errors";
import { quillsKey } from "../keys";

const budgetBase = client.quills[":workspaceId"].assistant.budget;
const providerKeysBase =
  client.quills[":workspaceId"].assistant["provider-keys"];

const getBudgetEndpoint = budgetBase.$get;
const updateBudgetEndpoint = budgetBase.$patch;
const putProviderKeysEndpoint = providerKeysBase.$put;
const deleteProviderKeysEndpoint = providerKeysBase.$delete;

export type GetAssistantBudgetRequest = InferRequestType<
  typeof getBudgetEndpoint
>;
export type GetAssistantBudgetResponse = InferResponseType<
  typeof getBudgetEndpoint,
  200
>;
export type UpdateAssistantBudgetRequest = InferRequestType<
  typeof updateBudgetEndpoint
>;
export type UpdateAssistantBudgetResponse = InferResponseType<
  typeof updateBudgetEndpoint,
  200
>;
export type PutAssistantProviderKeysRequest = InferRequestType<
  typeof putProviderKeysEndpoint
>;
export type PutAssistantProviderKeysResponse = InferResponseType<
  typeof putProviderKeysEndpoint,
  200
>;
export type DeleteAssistantProviderKeysRequest = InferRequestType<
  typeof deleteProviderKeysEndpoint
>;
export type DeleteAssistantProviderKeysResponse = InferResponseType<
  typeof deleteProviderKeysEndpoint,
  200
>;

async function runRequest<T>(call: () => Promise<Response>): Promise<T> {
  try {
    const response = await call();
    if (!response.ok) throw await toDetailedTeammateProblem(response);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}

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

export const getAssistantBudget = (input: GetAssistantBudgetRequest) =>
  runRequest<GetAssistantBudgetResponse>(() => getBudgetEndpoint(input));

export const updateAssistantBudget = (input: UpdateAssistantBudgetRequest) =>
  runRequest<UpdateAssistantBudgetResponse>(() => updateBudgetEndpoint(input));

export const putAssistantProviderKeys = (
  input: PutAssistantProviderKeysRequest,
) =>
  runRequest<PutAssistantProviderKeysResponse>(() =>
    putProviderKeysEndpoint(input),
  );

export const deleteAssistantProviderKeys = (
  input: DeleteAssistantProviderKeysRequest,
) =>
  runRequest<DeleteAssistantProviderKeysResponse>(() =>
    deleteProviderKeysEndpoint(input),
  );

export const getAssistantBudgetQuery = (
  input: GetAssistantBudgetRequest,
  viewer: Viewer,
) =>
  queryOptions<GetAssistantBudgetResponse, PortalProblem>({
    queryKey: getAssistantBudgetKey(input, viewer),
    queryFn: () => getAssistantBudget(input),
  });
