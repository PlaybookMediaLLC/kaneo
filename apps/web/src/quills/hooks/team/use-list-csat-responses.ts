import { useInfiniteQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listCsatResponsesInfiniteQuery,
  type ListCsatResponsesRequest,
} from "../../api/team/list-csat-responses";
export function useListCsatResponses(
  input: ListCsatResponsesRequest,
  viewer: Viewer,
) {
  return useInfiniteQuery({
    ...listCsatResponsesInfiniteQuery(input, viewer),
    enabled: Boolean(
      input.param.workspaceId && input.query.from && input.query.to,
    ),
  });
}
