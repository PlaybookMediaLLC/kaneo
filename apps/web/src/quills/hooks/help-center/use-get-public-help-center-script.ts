import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getPublicHelpCenterScriptQuery,
  type GetPublicHelpCenterScriptRequest,
} from "../../api/help-center/get-public-help-center-script";
export function useGetPublicHelpCenterScript(
  input: GetPublicHelpCenterScriptRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getPublicHelpCenterScriptQuery(input, viewer),
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: "always",
    retry: false,
    refetchInterval: (query) => (query.state.data?.script ? 10000 : false),
    refetchIntervalInBackground: false,
    enabled: Boolean(input.param.workspace),
  });
}
