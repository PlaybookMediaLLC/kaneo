import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  applyMacro,
  createMacro,
  deleteMacro,
  listMacrosQuery,
  updateMacro,
  type ApplyMacroRequest,
  type ApplyMacroResponse,
  type CreateMacroRequest,
  type CreateMacroResponse,
  type DeleteMacroRequest,
  type DeleteMacroResponse,
  type ListMacrosRequest,
  type UpdateMacroRequest,
  type UpdateMacroResponse,
} from "../../api/team/macros";

export function useListMacros(input: ListMacrosRequest, viewer: Viewer) {
  return useQuery({
    ...listMacrosQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useCreateMacro(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<CreateMacroResponse, PortalProblem, CreateMacroRequest>({
    mutationFn: (input) => createMacro(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listMacros",
        ),
      });
    },
  });
}

export function useUpdateMacro(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<UpdateMacroResponse, PortalProblem, UpdateMacroRequest>({
    mutationFn: (input) => updateMacro(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listMacros",
        ),
      });
    },
  });
}

export function useDeleteMacro(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<DeleteMacroResponse, PortalProblem, DeleteMacroRequest>({
    mutationFn: (input) => deleteMacro(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listMacros",
        ),
      });
    },
  });
}

export function useApplyMacro(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<ApplyMacroResponse, PortalProblem, ApplyMacroRequest>({
    mutationFn: (input) => applyMacro(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getConversation",
        ),
      });
    },
  });
}
