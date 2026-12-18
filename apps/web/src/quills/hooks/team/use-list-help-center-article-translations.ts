import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterArticleTranslationsQuery,
  type ListHelpCenterArticleTranslationsRequest,
} from "../../api/team/list-help-center-article-translations";
export function useListHelpCenterArticleTranslations(
  input: ListHelpCenterArticleTranslationsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterArticleTranslationsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.articleId),
  });
}
