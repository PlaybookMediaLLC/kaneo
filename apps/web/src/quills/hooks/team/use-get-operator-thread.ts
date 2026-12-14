import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getOperatorThreadQuery,
  type GetOperatorThreadRequest,
} from "../../api/team/get-operator-thread";
export function useGetOperatorThread(
  input: GetOperatorThreadRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getOperatorThreadQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.threadId),
  });
}
