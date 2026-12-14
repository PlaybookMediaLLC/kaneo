import { queryOptions } from "@tanstack/react-query";
import type { InferRequestType, InferResponseType } from "hono/client";
import type { PortalProblem, Viewer } from "../../core/types";
import { client } from "../client";
import { networkPortalProblem, toPortalProblem } from "../errors";
import { quillsKey } from "../keys";

const qaBase = client.quills[":workspaceId"].assistant.qa;
const scorecardsBase = qaBase.scorecards;
const evaluationsBase = qaBase.evaluations;

const listScorecardsEndpoint = scorecardsBase.$get;
const createScorecardEndpoint = scorecardsBase.$post;
const updateScorecardEndpoint = scorecardsBase[":scorecardId"].$patch;
const deleteScorecardEndpoint = scorecardsBase[":scorecardId"].$delete;

const listEvaluationsEndpoint = evaluationsBase.$get;
const createEvaluationEndpoint = evaluationsBase.$post;
const reviewEvaluationEndpoint = evaluationsBase[":evaluationId"].review.$post;
const addToEvalEndpoint = evaluationsBase[":evaluationId"]["add-to-eval"].$post;
const getMetricsEndpoint = qaBase.metrics.$get;

export type ListQaScorecardsRequest = InferRequestType<
  typeof listScorecardsEndpoint
>;
export type ListQaScorecardsResponse = InferResponseType<
  typeof listScorecardsEndpoint,
  200
>;
export type QaScorecardItem = ListQaScorecardsResponse["items"][number];
export type QaScorecardCriterionItem = QaScorecardItem["criteria"][number];

export type CreateQaScorecardRequest = InferRequestType<
  typeof createScorecardEndpoint
>;
export type CreateQaScorecardResponse = InferResponseType<
  typeof createScorecardEndpoint,
  200
>;

export type UpdateQaScorecardRequest = InferRequestType<
  typeof updateScorecardEndpoint
>;
export type UpdateQaScorecardResponse = InferResponseType<
  typeof updateScorecardEndpoint,
  200
>;

export type DeleteQaScorecardRequest = InferRequestType<
  typeof deleteScorecardEndpoint
>;
export type DeleteQaScorecardResponse = InferResponseType<
  typeof deleteScorecardEndpoint,
  200
>;

export type ListQaEvaluationsRequest = InferRequestType<
  typeof listEvaluationsEndpoint
>;
export type ListQaEvaluationsResponse = InferResponseType<
  typeof listEvaluationsEndpoint,
  200
>;
export type QaEvaluationItem = ListQaEvaluationsResponse["items"][number];
export type QaReviewStatus = QaEvaluationItem["reviewStatus"];

export type CreateQaEvaluationRequest = InferRequestType<
  typeof createEvaluationEndpoint
>;
export type CreateQaEvaluationResponse = InferResponseType<
  typeof createEvaluationEndpoint,
  200
>;

export type ReviewQaEvaluationRequest = InferRequestType<
  typeof reviewEvaluationEndpoint
>;
export type ReviewQaEvaluationResponse = InferResponseType<
  typeof reviewEvaluationEndpoint,
  200
>;

export type AddQaEvaluationToEvalRequest = InferRequestType<
  typeof addToEvalEndpoint
>;
export type AddQaEvaluationToEvalResponse = InferResponseType<
  typeof addToEvalEndpoint,
  200
>;

export type GetQaMetricsRequest = InferRequestType<typeof getMetricsEndpoint>;
export type GetQaMetricsResponse = InferResponseType<
  typeof getMetricsEndpoint,
  200
>;

async function runRequest<T>(call: () => Promise<Response>): Promise<T> {
  try {
    const response = await call();
    if (!response.ok) throw await toPortalProblem(response, "teammate", false);
    return (await response.json()) as T;
  } catch (error) {
    if (typeof error === "object" && error !== null && "kind" in error) {
      throw error;
    }
    throw networkPortalProblem();
  }
}

export const listQaScorecardsKey = (
  input: ListQaScorecardsRequest,
  viewer: Viewer,
) =>
  quillsKey(input.param.workspaceId, viewer, "team", "listQaScorecards", input);

export const listQaEvaluationsKey = (
  input: ListQaEvaluationsRequest,
  viewer: Viewer,
) =>
  quillsKey(
    input.param.workspaceId,
    viewer,
    "team",
    "listQaEvaluations",
    input,
  );

export const getQaMetricsKey = (input: GetQaMetricsRequest, viewer: Viewer) =>
  quillsKey(input.param.workspaceId, viewer, "team", "getQaMetrics", input);

export const listQaScorecards = (input: ListQaScorecardsRequest) =>
  runRequest<ListQaScorecardsResponse>(() => listScorecardsEndpoint(input));

export const createQaScorecard = (input: CreateQaScorecardRequest) =>
  runRequest<CreateQaScorecardResponse>(() => createScorecardEndpoint(input));

export const updateQaScorecard = (input: UpdateQaScorecardRequest) =>
  runRequest<UpdateQaScorecardResponse>(() => updateScorecardEndpoint(input));

export const deleteQaScorecard = (input: DeleteQaScorecardRequest) =>
  runRequest<DeleteQaScorecardResponse>(() => deleteScorecardEndpoint(input));

export const listQaEvaluations = (input: ListQaEvaluationsRequest) =>
  runRequest<ListQaEvaluationsResponse>(() => listEvaluationsEndpoint(input));

export const createQaEvaluation = (input: CreateQaEvaluationRequest) =>
  runRequest<CreateQaEvaluationResponse>(() => createEvaluationEndpoint(input));

export const reviewQaEvaluation = (input: ReviewQaEvaluationRequest) =>
  runRequest<ReviewQaEvaluationResponse>(() => reviewEvaluationEndpoint(input));

export const addQaEvaluationToEval = (input: AddQaEvaluationToEvalRequest) =>
  runRequest<AddQaEvaluationToEvalResponse>(() => addToEvalEndpoint(input));

export const getQaMetrics = (input: GetQaMetricsRequest) =>
  runRequest<GetQaMetricsResponse>(() => getMetricsEndpoint(input));

export const listQaScorecardsQuery = (
  input: ListQaScorecardsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListQaScorecardsResponse, PortalProblem>({
    queryKey: listQaScorecardsKey(input, viewer),
    queryFn: () => listQaScorecards(input),
  });

export const listQaEvaluationsQuery = (
  input: ListQaEvaluationsRequest,
  viewer: Viewer,
) =>
  queryOptions<ListQaEvaluationsResponse, PortalProblem>({
    queryKey: listQaEvaluationsKey(input, viewer),
    queryFn: () => listQaEvaluations(input),
  });

export const getQaMetricsQuery = (input: GetQaMetricsRequest, viewer: Viewer) =>
  queryOptions<GetQaMetricsResponse, PortalProblem>({
    queryKey: getQaMetricsKey(input, viewer),
    queryFn: () => getQaMetrics(input),
  });
