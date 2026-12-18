import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listSupportProductsQuery,
  type ListSupportProductsRequest,
} from "../../api/team/list-support-products";
export function useListSupportProducts(
  input: ListSupportProductsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listSupportProductsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
