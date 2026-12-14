import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteAssistantProviderKeys,
  getAssistantBudgetQuery,
  putAssistantProviderKeys,
  updateAssistantBudget,
  type DeleteAssistantProviderKeysRequest,
  type DeleteAssistantProviderKeysResponse,
  type GetAssistantBudgetRequest,
  type PutAssistantProviderKeysRequest,
  type PutAssistantProviderKeysResponse,
  type UpdateAssistantBudgetRequest,
  type UpdateAssistantBudgetResponse,
} from "../../api/team/assistant-budget";
import type { PortalProblem, Viewer } from "../../core/types";

export function useGetAssistantBudget(
  input: GetAssistantBudgetRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getAssistantBudgetQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

function invalidateBudget(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
  viewer: Viewer,
) {
  return queryClient.invalidateQueries({
    queryKey: quillsOperationKey(
      workspaceId,
      viewer,
      "team",
      "getAssistantBudget",
    ),
  });
}

export function useUpdateAssistantBudget(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateAssistantBudgetResponse,
    PortalProblem,
    UpdateAssistantBudgetRequest
  >({
    mutationFn: (input) => updateAssistantBudget(input),
    onSuccess: async (_data, input) => {
      await invalidateBudget(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function usePutAssistantProviderKeys(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    PutAssistantProviderKeysResponse,
    PortalProblem,
    PutAssistantProviderKeysRequest
  >({
    mutationFn: (input) => putAssistantProviderKeys(input),
    onSuccess: async (_data, input) => {
      await invalidateBudget(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useDeleteAssistantProviderKeys(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteAssistantProviderKeysResponse,
    PortalProblem,
    DeleteAssistantProviderKeysRequest
  >({
    mutationFn: (input) => deleteAssistantProviderKeys(input),
    onSuccess: async (_data, input) => {
      await invalidateBudget(queryClient, input.param.workspaceId, viewer);
    },
  });
}
