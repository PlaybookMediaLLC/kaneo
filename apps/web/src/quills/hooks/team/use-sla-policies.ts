import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  archiveSlaPolicy,
  createSlaPolicy,
  getSlaOfficeHoursQuery,
  listSlaPoliciesQuery,
  restoreSlaPolicy,
  updateSlaPolicy,
  type ArchiveSlaPolicyRequest,
  type ArchiveSlaPolicyResponse,
  type CreateSlaPolicyRequest,
  type CreateSlaPolicyResponse,
  type GetSlaOfficeHoursRequest,
  type ListSlaPoliciesRequest,
  type RestoreSlaPolicyRequest,
  type RestoreSlaPolicyResponse,
  type UpdateSlaPolicyRequest,
  type UpdateSlaPolicyResponse,
} from "../../api/team/sla-policies";

export { useListSlaPolicyOptions } from "./use-list-sla-policy-options";

async function invalidateSlaQueries(
  queryClient: QueryClient,
  workspaceId: string,
  viewer: Viewer,
) {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: quillsOperationKey(
        workspaceId,
        viewer,
        "team",
        "listSlaPolicies",
      ),
    }),
    queryClient.invalidateQueries({
      queryKey: quillsOperationKey(
        workspaceId,
        viewer,
        "team",
        "listSlaPolicyOptions",
      ),
    }),
  ]);
}

export function useListSlaPolicies(
  input: ListSlaPoliciesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listSlaPoliciesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useGetSlaOfficeHours(
  input: GetSlaOfficeHoursRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getSlaOfficeHoursQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useCreateSlaPolicy(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateSlaPolicyResponse,
    PortalProblem,
    CreateSlaPolicyRequest
  >({
    mutationFn: (input) => createSlaPolicy(input),
    onSuccess: async (_data, input) => {
      await invalidateSlaQueries(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useUpdateSlaPolicy(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateSlaPolicyResponse,
    PortalProblem,
    UpdateSlaPolicyRequest
  >({
    mutationFn: (input) => updateSlaPolicy(input),
    onSuccess: async (_data, input) => {
      await invalidateSlaQueries(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useArchiveSlaPolicy(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ArchiveSlaPolicyResponse,
    PortalProblem,
    ArchiveSlaPolicyRequest
  >({
    mutationFn: (input) => archiveSlaPolicy(input),
    onSuccess: async (_data, input) => {
      await invalidateSlaQueries(queryClient, input.param.workspaceId, viewer);
    },
  });
}

export function useRestoreSlaPolicy(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    RestoreSlaPolicyResponse,
    PortalProblem,
    RestoreSlaPolicyRequest
  >({
    mutationFn: (input) => restoreSlaPolicy(input),
    onSuccess: async (_data, input) => {
      await invalidateSlaQueries(queryClient, input.param.workspaceId, viewer);
    },
  });
}
