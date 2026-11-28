import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  setUndoSendSettings,
  type SetUndoSendSettingsRequest,
  type SetUndoSendSettingsResponse,
} from "../../api/team/set-undo-send-settings";

export function useSetUndoSendSettings(viewer: Viewer) {
  const client = useQueryClient();
  return useMutation<
    SetUndoSendSettingsResponse,
    PortalProblem,
    SetUndoSendSettingsRequest
  >({
    mutationFn: setUndoSendSettings,
    onSuccess: async (_data, input) => {
      await client.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getUndoSendSettings",
        ),
      });
    },
  });
}
