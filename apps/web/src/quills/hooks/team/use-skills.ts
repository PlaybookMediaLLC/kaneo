import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  createSkill,
  deleteSkill,
  listAssistantToolsQuery,
  listSkillsQuery,
  updateSkill,
  type CreateSkillRequest,
  type CreateSkillResponse,
  type DeleteSkillRequest,
  type DeleteSkillResponse,
  type ListAssistantToolsRequest,
  type ListSkillsRequest,
  type UpdateSkillRequest,
  type UpdateSkillResponse,
} from "../../api/team/skills";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListSkills(input: ListSkillsRequest, viewer: Viewer) {
  return useQuery({
    ...listSkillsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useListAssistantTools(
  input: ListAssistantToolsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listAssistantToolsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useCreateSkill(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<CreateSkillResponse, PortalProblem, CreateSkillRequest>({
    mutationFn: (input) => createSkill(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listSkills",
        ),
      });
    },
  });
}

export function useUpdateSkill(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<UpdateSkillResponse, PortalProblem, UpdateSkillRequest>({
    mutationFn: (input) => updateSkill(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listSkills",
        ),
      });
    },
  });
}

export function useDeleteSkill(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<DeleteSkillResponse, PortalProblem, DeleteSkillRequest>({
    mutationFn: (input) => deleteSkill(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listSkills",
        ),
      });
    },
  });
}
