import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listStatusTemplatesQuery,
  type ListStatusTemplatesRequest,
} from "../../api/team/list-status-templates";
export function useListStatusTemplates(
  input: ListStatusTemplatesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listStatusTemplatesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
