import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteSkill,
  type DeleteSkillRequest,
  type DeleteSkillResponse,
} from "../../api/team/delete-skill";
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
