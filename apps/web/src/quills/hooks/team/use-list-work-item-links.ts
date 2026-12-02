import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listWorkItemLinksQuery,
  type ListWorkItemLinksRequest,
} from "../../api/team/list-work-item-links";
export function useListWorkItemLinks(
  input: ListWorkItemLinksRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listWorkItemLinksQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
