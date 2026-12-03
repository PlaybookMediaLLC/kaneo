import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateSetupState,
  type UpdateSetupStateRequest,
  type UpdateSetupStateResponse,
} from "../../api/team/update-setup-state";
export function useUpdateSetupState(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateSetupStateResponse,
    PortalProblem,
    UpdateSetupStateRequest
  >({
    mutationFn: (input) => updateSetupState(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getSetupState",
        ),
      });
    },
  });
}
