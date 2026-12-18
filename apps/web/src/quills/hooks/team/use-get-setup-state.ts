import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getSetupStateQuery,
  type GetSetupStateRequest,
} from "../../api/team/get-setup-state";
export function useGetSetupState(input: GetSetupStateRequest, viewer: Viewer) {
  return useQuery({
    ...getSetupStateQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
}
