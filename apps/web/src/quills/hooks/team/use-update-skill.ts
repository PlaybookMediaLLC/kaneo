import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateSkill,
  type UpdateSkillRequest,
  type UpdateSkillResponse,
} from "../../api/team/update-skill";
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
