import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listStatusSubscribersQuery,
  type ListStatusSubscribersRequest,
} from "../../api/team/list-status-subscribers";
export function useListStatusSubscribers(
  input: ListStatusSubscribersRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listStatusSubscribersQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
