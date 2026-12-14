import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  type ApplyOperatorProposalRequest,
  type ApplyOperatorProposalResponse,
  applyOperatorProposal,
  type CreateOperatorProposalRequest,
  type CreateOperatorProposalResponse,
  type CreateOperatorThreadRequest,
  type CreateOperatorThreadResponse,
  createOperatorProposal,
  createOperatorThread,
  type GetOperatorOverviewRequest,
  type GetOperatorThreadRequest,
  getOperatorOverviewQuery,
  getOperatorThreadQuery,
  type ListOperatorProposalsRequest,
  type ListOperatorThreadsRequest,
  listOperatorProposalsQuery,
  listOperatorThreadsQuery,
  type PostOperatorMessageRequest,
  type PostOperatorMessageResponse,
  postOperatorMessage,
  type RejectOperatorProposalRequest,
  type RejectOperatorProposalResponse,
  rejectOperatorProposal,
} from "../../api/team/operator";
import type { PortalProblem, Viewer } from "../../core/types";

export function useOperatorOverview(
  input: GetOperatorOverviewRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getOperatorOverviewQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useOperatorThreads(
  input: ListOperatorThreadsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listOperatorThreadsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useOperatorThread(
  input: GetOperatorThreadRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getOperatorThreadQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.threadId),
  });
}

export function useOperatorProposals(
  input: ListOperatorProposalsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listOperatorProposalsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

function invalidateOperations(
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

export function useCreateOperatorThread(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateOperatorThreadResponse,
    PortalProblem,
    CreateOperatorThreadRequest
  >({
    mutationFn: (input) => createOperatorThread(input),
    onSuccess: async (_data, input) => {
      await invalidateOperations(queryClient, input.param.workspaceId, viewer, [
        "listOperatorThreads",
      ]);
    },
  });
}

export function usePostOperatorMessage(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PostOperatorMessageResponse,
    PortalProblem,
    PostOperatorMessageRequest
  >({
    mutationFn: (input) => postOperatorMessage(input),
    onSuccess: async (_data, input) => {
      await invalidateOperations(queryClient, input.param.workspaceId, viewer, [
        "getOperatorThread",
        "listOperatorThreads",
      ]);
    },
  });
}

export function useCreateOperatorProposal(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateOperatorProposalResponse,
    PortalProblem,
    CreateOperatorProposalRequest
  >({
    mutationFn: (input) => createOperatorProposal(input),
    onSuccess: async (_data, input) => {
      await invalidateOperations(queryClient, input.param.workspaceId, viewer, [
        "listOperatorProposals",
        "getOperatorOverview",
        "getOperatorThread",
      ]);
    },
  });
}

export function useApplyOperatorProposal(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ApplyOperatorProposalResponse,
    PortalProblem,
    ApplyOperatorProposalRequest
  >({
    mutationFn: (input) => applyOperatorProposal(input),
    onSuccess: async (_data, input) => {
      await invalidateOperations(queryClient, input.param.workspaceId, viewer, [
        "listOperatorProposals",
        "getOperatorOverview",
        "getOperatorThread",
      ]);
    },
  });
}

export function useRejectOperatorProposal(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RejectOperatorProposalResponse,
    PortalProblem,
    RejectOperatorProposalRequest
  >({
    mutationFn: (input) => rejectOperatorProposal(input),
    onSuccess: async (_data, input) => {
      await invalidateOperations(queryClient, input.param.workspaceId, viewer, [
        "listOperatorProposals",
        "getOperatorOverview",
        "getOperatorThread",
      ]);
    },
  });
}
