import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listOperatorThreadsQuery,
  type ListOperatorThreadsRequest,
} from "../../api/team/list-operator-threads";
export function useListOperatorThreads(
  input: ListOperatorThreadsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listOperatorThreadsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
