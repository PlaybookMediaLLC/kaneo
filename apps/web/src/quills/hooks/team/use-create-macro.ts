import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createMacro,
  type CreateMacroRequest,
  type CreateMacroResponse,
} from "../../api/team/create-macro";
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
