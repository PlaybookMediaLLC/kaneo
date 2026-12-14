import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  addQaEvaluationToEval,
  createQaEvaluation,
  createQaScorecard,
  deleteQaScorecard,
  getQaMetricsQuery,
  listQaEvaluationsQuery,
  listQaScorecardsQuery,
  reviewQaEvaluation,
  updateQaScorecard,
  type AddQaEvaluationToEvalRequest,
  type AddQaEvaluationToEvalResponse,
  type CreateQaEvaluationRequest,
  type CreateQaEvaluationResponse,
  type CreateQaScorecardRequest,
  type CreateQaScorecardResponse,
  type DeleteQaScorecardRequest,
  type DeleteQaScorecardResponse,
  type GetQaMetricsRequest,
  type ListQaEvaluationsRequest,
  type ListQaScorecardsRequest,
  type ReviewQaEvaluationRequest,
  type ReviewQaEvaluationResponse,
  type UpdateQaScorecardRequest,
  type UpdateQaScorecardResponse,
} from "../../api/team/qa-monitors";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListQaScorecards(
  input: ListQaScorecardsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listQaScorecardsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useListQaEvaluations(
  input: ListQaEvaluationsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listQaEvaluationsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useGetQaMetrics(input: GetQaMetricsRequest, viewer: Viewer) {
  return useQuery({
    ...getQaMetricsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

function invalidateQaOps(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
  viewer: Viewer,
  operations: readonly string[],
) {
  return Promise.all(
    operations.map((op) =>
      queryClient.invalidateQueries({
        queryKey: quillsOperationKey(workspaceId, viewer, "team", op),
      }),
    ),
  );
}

export function useCreateQaScorecard(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateQaScorecardResponse,
    PortalProblem,
    CreateQaScorecardRequest
  >({
    mutationFn: (input) => createQaScorecard(input),
    onSuccess: (_data, input) =>
      invalidateQaOps(queryClient, input.param.workspaceId, viewer, [
        "listQaScorecards",
      ]),
  });
}

export function useUpdateQaScorecard(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateQaScorecardResponse,
    PortalProblem,
    UpdateQaScorecardRequest
  >({
    mutationFn: (input) => updateQaScorecard(input),
    onSuccess: (_data, input) =>
      invalidateQaOps(queryClient, input.param.workspaceId, viewer, [
        "listQaScorecards",
      ]),
  });
}

export function useDeleteQaScorecard(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteQaScorecardResponse,
    PortalProblem,
    DeleteQaScorecardRequest
  >({
    mutationFn: (input) => deleteQaScorecard(input),
    onSuccess: (_data, input) =>
      invalidateQaOps(queryClient, input.param.workspaceId, viewer, [
        "listQaScorecards",
        "listQaEvaluations",
        "getQaMetrics",
      ]),
  });
}

export function useCreateQaEvaluation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateQaEvaluationResponse,
    PortalProblem,
    CreateQaEvaluationRequest
  >({
    mutationFn: (input) => createQaEvaluation(input),
    onSuccess: (_data, input) =>
      invalidateQaOps(queryClient, input.param.workspaceId, viewer, [
        "listQaEvaluations",
        "getQaMetrics",
      ]),
  });
}

export function useReviewQaEvaluation(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReviewQaEvaluationResponse,
    PortalProblem,
    ReviewQaEvaluationRequest
  >({
    mutationFn: (input) => reviewQaEvaluation(input),
    onSuccess: (_data, input) =>
      invalidateQaOps(queryClient, input.param.workspaceId, viewer, [
        "listQaEvaluations",
        "getQaMetrics",
      ]),
  });
}

export function useAddQaEvaluationToEval(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    AddQaEvaluationToEvalResponse,
    PortalProblem,
    AddQaEvaluationToEvalRequest
  >({
    mutationFn: (input) => addQaEvaluationToEval(input),
    onSuccess: (_data, input) =>
      invalidateQaOps(queryClient, input.param.workspaceId, viewer, [
        "listQaEvaluations",
        "getQaMetrics",
        "listEvalRuns",
      ]),
  });
}
