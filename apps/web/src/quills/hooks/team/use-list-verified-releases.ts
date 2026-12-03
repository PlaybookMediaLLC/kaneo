import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listVerifiedReleasesQuery,
  type ListVerifiedReleasesRequest,
} from "../../api/team/list-verified-releases";
export function useListVerifiedReleases(
  input: ListVerifiedReleasesRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listVerifiedReleasesQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
