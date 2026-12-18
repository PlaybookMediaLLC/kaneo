import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listBrandsQuery,
  type ListBrandsRequest,
} from "../../api/team/list-brands";
export function useListBrands(input: ListBrandsRequest, viewer: Viewer) {
  return useQuery({
    ...listBrandsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
