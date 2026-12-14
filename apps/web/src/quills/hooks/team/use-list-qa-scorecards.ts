import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listQaScorecardsQuery,
  type ListQaScorecardsRequest,
} from "../../api/team/list-qa-scorecards";
export function useListQaScorecards(
  input: ListQaScorecardsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listQaScorecardsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
