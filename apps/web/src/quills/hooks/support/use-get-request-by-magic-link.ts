import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getRequestByMagicLinkQuery,
  type GetRequestByMagicLinkRequest,
} from "../../api/support/get-request-by-magic-link";
export function useGetRequestByMagicLink(
  input: GetRequestByMagicLinkRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getRequestByMagicLinkQuery(input, viewer),
    enabled: Boolean(input.param.workspace && input.param.token),
  });
}
