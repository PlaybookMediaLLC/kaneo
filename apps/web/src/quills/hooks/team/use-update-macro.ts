import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateMacro,
  type UpdateMacroRequest,
  type UpdateMacroResponse,
} from "../../api/team/update-macro";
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
