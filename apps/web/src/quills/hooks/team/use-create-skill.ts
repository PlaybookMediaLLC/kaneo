import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createSkill,
  type CreateSkillRequest,
  type CreateSkillResponse,
} from "../../api/team/create-skill";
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
