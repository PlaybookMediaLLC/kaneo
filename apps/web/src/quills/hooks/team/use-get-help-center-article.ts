import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getHelpCenterArticleQuery,
  type GetHelpCenterArticleRequest,
} from "../../api/team/get-help-center-article";
export function useGetHelpCenterArticle(
  input: GetHelpCenterArticleRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getHelpCenterArticleQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.articleId),
  });
}
