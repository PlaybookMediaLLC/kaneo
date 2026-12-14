import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  createAssistantRelease,
  diffAssistantReleaseQuery,
  evalAssistantRelease,
  getAssistantReleaseQuery,
  listAssistantReleasesQuery,
  promoteAssistantRelease,
  rollbackAssistantRelease,
  type CreateAssistantReleaseRequest,
  type CreateAssistantReleaseResponse,
  type DiffAssistantReleaseRequest,
  type EvalAssistantReleaseRequest,
  type EvalAssistantReleaseResponse,
  type GetAssistantReleaseRequest,
  type ListAssistantReleasesRequest,
  type PromoteAssistantReleaseRequest,
  type PromoteAssistantReleaseResponse,
  type RollbackAssistantReleaseRequest,
  type RollbackAssistantReleaseResponse,
} from "../../api/team/assistant-releases";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListAssistantReleases(
  input: ListAssistantReleasesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantReleasesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useGetAssistantRelease(
  input: GetAssistantReleaseRequest,
  viewer: Viewer,
  enabled = true,
) {
  return useQuery({
    ...getAssistantReleaseQuery(input, viewer),
    enabled:
      enabled && Boolean(input.param.workspaceId && input.param.releaseId),
  });
}

export function useDiffAssistantRelease(
  input: DiffAssistantReleaseRequest,
  viewer: Viewer,
  enabled = true,
) {
  return useQuery({
    ...diffAssistantReleaseQuery(input, viewer),
    enabled:
      enabled && Boolean(input.param.workspaceId && input.param.releaseId),
  });
}

function invalidateReleaseOps(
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

export function useCreateAssistantRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateAssistantReleaseResponse,
    PortalProblem,
    CreateAssistantReleaseRequest
  >({
    mutationFn: (input) => createAssistantRelease(input),
    onSuccess: (_data, input) =>
      invalidateReleaseOps(queryClient, input.param.workspaceId, viewer, [
        "listAssistantReleases",
      ]),
  });
}

export function useEvalAssistantRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    EvalAssistantReleaseResponse,
    PortalProblem,
    EvalAssistantReleaseRequest
  >({
    mutationFn: (input) => evalAssistantRelease(input),
    onSuccess: (_data, input) =>
      invalidateReleaseOps(queryClient, input.param.workspaceId, viewer, [
        "listAssistantReleases",
        "getAssistantRelease",
        "listEvalRuns",
      ]),
  });
}

export function usePromoteAssistantRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PromoteAssistantReleaseResponse,
    PortalProblem,
    PromoteAssistantReleaseRequest
  >({
    mutationFn: (input) => promoteAssistantRelease(input),
    onSuccess: (_data, input) =>
      invalidateReleaseOps(queryClient, input.param.workspaceId, viewer, [
        "listAssistantReleases",
        "getAssistantRelease",
        "diffAssistantRelease",
      ]),
  });
}

export function useRollbackAssistantRelease(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RollbackAssistantReleaseResponse,
    PortalProblem,
    RollbackAssistantReleaseRequest
  >({
    mutationFn: (input) => rollbackAssistantRelease(input),
    onSuccess: (_data, input) =>
      invalidateReleaseOps(queryClient, input.param.workspaceId, viewer, [
        "listAssistantReleases",
        "getAssistantRelease",
        "diffAssistantRelease",
      ]),
  });
}
