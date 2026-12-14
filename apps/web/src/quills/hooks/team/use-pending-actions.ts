import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  approvePendingAction,
  decidePendingAction,
  getPendingActionQuery,
  listPendingActionsQuery,
  rejectPendingAction,
  type ApprovePendingActionRequest,
  type ApprovePendingActionResponse,
  type DecidePendingActionRequest,
  type DecidePendingActionResponse,
  type GetPendingActionRequest,
  type ListPendingActionsRequest,
  type RejectPendingActionRequest,
  type RejectPendingActionResponse,
} from "../../api/team/pending-actions";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListPendingActions(
  input: ListPendingActionsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listPendingActionsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useGetPendingAction(
  input: GetPendingActionRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getPendingActionQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.actionId),
  });
}

function invalidatePendingActions(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
  viewer: Viewer,
) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: quillsOperationKey(
        workspaceId,
        viewer,
        "team",
        "listPendingActions",
      ),
    }),
    queryClient.invalidateQueries({
      queryKey: quillsOperationKey(
        workspaceId,
        viewer,
        "team",
        "getPendingAction",
      ),
    }),
    queryClient.invalidateQueries({
      queryKey: quillsOperationKey(
        workspaceId,
        viewer,
        "team",
        "getConversation",
      ),
    }),
  ]);
}

export function useApprovePendingAction(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ApprovePendingActionResponse,
    PortalProblem,
    ApprovePendingActionRequest
  >({
    mutationFn: (input) => approvePendingAction(input),
    onSuccess: async (_data, input) => {
      await invalidatePendingActions(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function useRejectPendingAction(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RejectPendingActionResponse,
    PortalProblem,
    RejectPendingActionRequest
  >({
    mutationFn: (input) => rejectPendingAction(input),
    onSuccess: async (_data, input) => {
      await invalidatePendingActions(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}

export function useDecidePendingAction(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DecidePendingActionResponse,
    PortalProblem,
    DecidePendingActionRequest
  >({
    mutationFn: (input) => decidePendingAction(input),
    onSuccess: async (_data, input) => {
      await invalidatePendingActions(
        queryClient,
        input.param.workspaceId,
        viewer,
      );
    },
  });
}
