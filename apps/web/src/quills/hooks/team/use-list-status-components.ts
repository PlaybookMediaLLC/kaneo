import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listStatusComponentsQuery,
  type ListStatusComponentsRequest,
} from "../../api/team/list-status-components";
export function useListStatusComponents(
  input: ListStatusComponentsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listStatusComponentsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
