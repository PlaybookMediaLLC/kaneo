import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listWebSourcesQuery,
  type ListWebSourcesRequest,
} from "../../api/team/list-web-sources";
export function useListWebSources(
  input: ListWebSourcesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listWebSourcesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
    refetchInterval: (query) =>
      query.state.data?.items.some((source) => source.status === "pending")
        ? 5000
        : false,
  });
}
