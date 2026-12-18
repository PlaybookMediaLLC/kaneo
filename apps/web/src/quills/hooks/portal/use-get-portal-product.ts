import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getPortalProductQuery,
  type GetPortalProductRequest,
} from "../../api/portal/get-portal-product";
export function useGetPortalProduct(
  input: GetPortalProductRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getPortalProductQuery(input, viewer),
    enabled: Boolean(input.param.workspace && input.param.product),
  });
}
