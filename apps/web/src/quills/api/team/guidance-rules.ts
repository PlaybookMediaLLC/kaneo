import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const base = client.quills[":workspaceId"].assistant["guidance-rules"];
const listEndpoint = base.$get;
const createEndpoint = base.$post;
const updateEndpoint = base[":ruleId"].$patch;
const deleteEndpoint = base[":ruleId"].$delete;
const reorderEndpoint = base.order.$put;
const statsEndpoint = base.stats.$get;

export type ListGuidanceRulesRequest = InferRequestType<typeof listEndpoint>;
export type ListGuidanceRulesResponse = InferResponseType<
  typeof listEndpoint,
  200
>;
export type GuidanceRuleItem = ListGuidanceRulesResponse["items"][number];
export type CreateGuidanceRuleRequest = InferRequestType<typeof createEndpoint>;
export type CreateGuidanceRuleResponse = InferResponseType<
  typeof createEndpoint,
  200
>;
export type UpdateGuidanceRuleRequest = InferRequestType<typeof updateEndpoint>;
export type UpdateGuidanceRuleResponse = InferResponseType<
  typeof updateEndpoint,
  200
>;
export type DeleteGuidanceRuleRequest = InferRequestType<typeof deleteEndpoint>;
export type DeleteGuidanceRuleResponse = InferResponseType<
  typeof deleteEndpoint,
  200
>;
export type ReorderGuidanceRulesRequest = InferRequestType<
  typeof reorderEndpoint
>;
export type ReorderGuidanceRulesResponse = InferResponseType<
  typeof reorderEndpoint,
  200
>;
export type GetGuidanceRuleStatsRequest = InferRequestType<
  typeof statsEndpoint
>;
export type GetGuidanceRuleStatsResponse = InferResponseType<
  typeof statsEndpoint,
  200
>;
export type GuidanceRuleStatItem =
  GetGuidanceRuleStatsResponse["items"][number];

async function runRequest<T>(call: () => Promise<Response>): Promise<T> {
  try {
    const response = await call();
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error)
      throw error;
    throw networkPortalProblem();
  }
}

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

export const getGuidanceRuleStatsKey = (
  input: GetGuidanceRuleStatsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "getGuidanceRuleStats",
    input,
  );

export const listGuidanceRules = (input: ListGuidanceRulesRequest) =>
  runRequest<ListGuidanceRulesResponse>(() => listEndpoint(input));

export const createGuidanceRule = (input: CreateGuidanceRuleRequest) =>
  runRequest<CreateGuidanceRuleResponse>(() => createEndpoint(input));

export const updateGuidanceRule = (input: UpdateGuidanceRuleRequest) =>
  runRequest<UpdateGuidanceRuleResponse>(() => updateEndpoint(input));

export const deleteGuidanceRule = (input: DeleteGuidanceRuleRequest) =>
  runRequest<DeleteGuidanceRuleResponse>(() => deleteEndpoint(input));

export const reorderGuidanceRules = (input: ReorderGuidanceRulesRequest) =>
  runRequest<ReorderGuidanceRulesResponse>(() => reorderEndpoint(input));

export const getGuidanceRuleStats = (input: GetGuidanceRuleStatsRequest) =>
  runRequest<GetGuidanceRuleStatsResponse>(() => statsEndpoint(input));

export const listGuidanceRulesQuery = (
  input: ListGuidanceRulesRequest,
  viewer: Viewer,
) =>
  queryOptions<ListGuidanceRulesResponse, PortalProblem>({
    queryKey: listGuidanceRulesKey(input, viewer),
    queryFn: () => listGuidanceRules(input),
  });

export const getGuidanceRuleStatsQuery = (
  input: GetGuidanceRuleStatsRequest,
  viewer: Viewer,
) =>
  queryOptions<GetGuidanceRuleStatsResponse, PortalProblem>({
    queryKey: getGuidanceRuleStatsKey(input, viewer),
    queryFn: () => getGuidanceRuleStats(input),
  });
