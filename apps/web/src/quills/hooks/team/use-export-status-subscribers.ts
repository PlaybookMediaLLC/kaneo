import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  exportStatusSubscribersQuery,
  type ExportStatusSubscribersRequest,
} from "../../api/team/export-status-subscribers";
export function useExportStatusSubscribers(
  input: ExportStatusSubscribersRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...exportStatusSubscribersQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
