import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getVerifiedReleaseQuery,
  type GetVerifiedReleaseRequest,
} from "../../api/team/get-verified-release";
export function useGetVerifiedRelease(
  input: GetVerifiedReleaseRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getVerifiedReleaseQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.releaseId),
  });
}
