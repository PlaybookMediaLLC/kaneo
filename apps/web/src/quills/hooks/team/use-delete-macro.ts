import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteMacro,
  type DeleteMacroRequest,
  type DeleteMacroResponse,
} from "../../api/team/delete-macro";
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
