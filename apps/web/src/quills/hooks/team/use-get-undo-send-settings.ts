import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getUndoSendSettingsQuery,
  type GetUndoSendSettingsRequest,
} from "../../api/team/get-undo-send-settings";

export function useGetUndoSendSettings(
  input: GetUndoSendSettingsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getUndoSendSettingsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
