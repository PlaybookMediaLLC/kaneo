import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listMacrosQuery,
  type ListMacrosRequest,
} from "../../api/team/list-macros";
export function useListMacros(input: ListMacrosRequest, viewer: Viewer) {
  return useQuery({
    ...listMacrosQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
