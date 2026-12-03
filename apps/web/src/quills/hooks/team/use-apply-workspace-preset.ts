import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  applyWorkspacePreset,
  type ApplyWorkspacePresetRequest,
  type ApplyWorkspacePresetResponse,
} from "../../api/team/apply-workspace-preset";
export function useApplyWorkspacePreset(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ApplyWorkspacePresetResponse,
    PortalProblem,
    ApplyWorkspacePresetRequest
  >({
    mutationFn: (input) => applyWorkspacePreset(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listSettings",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getSetupState",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getFeatureFlagSettings",
          ),
        }),
      ]);
    },
  });
}
