import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listSlaPoliciesQuery,
  type ListSlaPoliciesRequest,
} from "../../api/team/list-sla-policies";
export function useListSlaPolicies(
  input: ListSlaPoliciesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listSlaPoliciesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
