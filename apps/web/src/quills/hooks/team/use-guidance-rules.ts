import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  createGuidanceRule,
  deleteGuidanceRule,
  getGuidanceRuleStatsQuery,
  listGuidanceRulesQuery,
  reorderGuidanceRules,
  updateGuidanceRule,
  type CreateGuidanceRuleRequest,
  type CreateGuidanceRuleResponse,
  type DeleteGuidanceRuleRequest,
  type DeleteGuidanceRuleResponse,
  type GetGuidanceRuleStatsRequest,
  type ListGuidanceRulesRequest,
  type ReorderGuidanceRulesRequest,
  type ReorderGuidanceRulesResponse,
  type UpdateGuidanceRuleRequest,
  type UpdateGuidanceRuleResponse,
} from "../../api/team/guidance-rules";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListGuidanceRules(
  input: ListGuidanceRulesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listGuidanceRulesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useGetGuidanceRuleStats(
  input: GetGuidanceRuleStatsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getGuidanceRuleStatsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

function invalidateGuidance(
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
        "listGuidanceRules",
      ),
    }),
    queryClient.invalidateQueries({
      queryKey: quillsOperationKey(
        workspaceId,
        viewer,
        "team",
        "getGuidanceRuleStats",
      ),
    }),
  ]);
}

export function useCreateGuidanceRule(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateGuidanceRuleResponse,
    PortalProblem,
    CreateGuidanceRuleRequest
  >({
    mutationFn: (input) => createGuidanceRule(input),
    onSuccess: async (_data, input) => {
      await invalidateGuidance(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useUpdateGuidanceRule(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateGuidanceRuleResponse,
    PortalProblem,
    UpdateGuidanceRuleRequest
  >({
    mutationFn: (input) => updateGuidanceRule(input),
    onSuccess: async (_data, input) => {
      await invalidateGuidance(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useDeleteGuidanceRule(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteGuidanceRuleResponse,
    PortalProblem,
    DeleteGuidanceRuleRequest
  >({
    mutationFn: (input) => deleteGuidanceRule(input),
    onSuccess: async (_data, input) => {
      await invalidateGuidance(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useReorderGuidanceRules(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReorderGuidanceRulesResponse,
    PortalProblem,
    ReorderGuidanceRulesRequest
  >({
    mutationFn: (input) => reorderGuidanceRules(input),
    onSuccess: async (_data, input) => {
      await invalidateGuidance(queryClient, input.param.workspaceId, viewer);
    },
  });
}
