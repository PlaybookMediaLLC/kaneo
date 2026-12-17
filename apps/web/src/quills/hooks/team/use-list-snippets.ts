import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listSnippetsQuery,
  type ListSnippetsRequest,
} from "../../api/team/list-snippets";
export function useListSnippets(input: ListSnippetsRequest, viewer: Viewer) {
  return useQuery({
    ...listSnippetsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
