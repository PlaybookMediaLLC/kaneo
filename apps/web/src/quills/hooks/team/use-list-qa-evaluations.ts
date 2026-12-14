import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listQaEvaluationsQuery,
  type ListQaEvaluationsRequest,
} from "../../api/team/list-qa-evaluations";
export function useListQaEvaluations(
  input: ListQaEvaluationsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listQaEvaluationsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
