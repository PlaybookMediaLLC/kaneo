import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createWorkflow,
  deleteWorkflow,
  getWorkflowEffectivenessQuery,
  getWorkflowQuery,
  listWorkflowRunEventsQuery,
  listWorkflowRunsQuery,
  listWorkflowsQuery,
  listWorkflowVersionsQuery,
  pauseWorkflow,
  previewWorkflow,
  publishWorkflow,
  reorderWorkflows,
  restoreWorkflowVersion,
  updateWorkflow,
  type CreateWorkflowRequest,
  type CreateWorkflowResponse,
  type DeleteWorkflowRequest,
  type DeleteWorkflowResponse,
  type GetWorkflowEffectivenessRequest,
  type GetWorkflowRequest,
  type ListWorkflowRunEventsRequest,
  type ListWorkflowRunsRequest,
  type ListWorkflowsRequest,
  type ListWorkflowVersionsRequest,
  type PauseWorkflowRequest,
  type PauseWorkflowResponse,
  type PreviewWorkflowRequest,
  type PreviewWorkflowResponse,
  type PublishWorkflowRequest,
  type PublishWorkflowResponse,
  type ReorderWorkflowsRequest,
  type ReorderWorkflowsResponse,
  type RestoreWorkflowVersionRequest,
  type RestoreWorkflowVersionResponse,
  type UpdateWorkflowRequest,
  type UpdateWorkflowResponse,
} from "../../api/team/automation-workflows";

async function invalidateWorkflowQueries(
  queryClient: QueryClient,
  workspaceId: string,
  viewer: Viewer,
) {
  await Promise.all(
    ["listWorkflows", "getWorkflow", "listWorkflowVersions"].map((op) =>
      queryClient.invalidateQueries({
        queryKey: quillsOperationKey(workspaceId, viewer, "team", op),
      }),
    ),
  );
}

export function useListWorkflows(input: ListWorkflowsRequest, viewer: Viewer) {
  return useQuery({
    ...listWorkflowsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useGetWorkflow(input: GetWorkflowRequest, viewer: Viewer) {
  return useQuery({
    ...getWorkflowQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.workflowId),
  });
}

export function useListWorkflowVersions(
  input: ListWorkflowVersionsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listWorkflowVersionsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.workflowId),
  });
}

export function useListWorkflowRuns(
  input: ListWorkflowRunsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listWorkflowRunsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.workflowId),
  });
}

export function useListWorkflowRunEvents(
  input: ListWorkflowRunEventsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listWorkflowRunEventsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.runId),
  });
}

export function useGetWorkflowEffectiveness(
  input: GetWorkflowEffectivenessRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getWorkflowEffectivenessQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useCreateWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateWorkflowResponse,
    PortalProblem,
    CreateWorkflowRequest
  >({
    mutationFn: (input) => createWorkflow(input),
    onSuccess: async (_data, input) => {
      await invalidateWorkflowQueries(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function useUpdateWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateWorkflowResponse,
    PortalProblem,
    UpdateWorkflowRequest
  >({
    mutationFn: (input) => updateWorkflow(input),
    onSuccess: async (_data, input) => {
      await invalidateWorkflowQueries(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function useDeleteWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteWorkflowResponse,
    PortalProblem,
    DeleteWorkflowRequest
  >({
    mutationFn: (input) => deleteWorkflow(input),
    onSuccess: async (_data, input) => {
      await invalidateWorkflowQueries(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function useReorderWorkflows(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReorderWorkflowsResponse,
    PortalProblem,
    ReorderWorkflowsRequest
  >({
    mutationFn: (input) => reorderWorkflows(input),
    onSuccess: async (_data, input) => {
      await invalidateWorkflowQueries(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function usePublishWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PublishWorkflowResponse,
    PortalProblem,
    PublishWorkflowRequest
  >({
    mutationFn: (input) => publishWorkflow(input),
    onSuccess: async (_data, input) => {
      await invalidateWorkflowQueries(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function usePauseWorkflow(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PauseWorkflowResponse,
    PortalProblem,
    PauseWorkflowRequest
  >({
    mutationFn: (input) => pauseWorkflow(input),
    onSuccess: async (_data, input) => {
      await invalidateWorkflowQueries(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function useRestoreWorkflowVersion(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RestoreWorkflowVersionResponse,
    PortalProblem,
    RestoreWorkflowVersionRequest
  >({
    mutationFn: (input) => restoreWorkflowVersion(input),
    onSuccess: async (_data, input) => {
      await invalidateWorkflowQueries(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function usePreviewWorkflow() {
  return useMutation<
    PreviewWorkflowResponse,
    PortalProblem,
    PreviewWorkflowRequest
  >({
    mutationFn: (input) => previewWorkflow(input),
  });
}
