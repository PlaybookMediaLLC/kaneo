import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterCategoryTranslationsQuery,
  type ListHelpCenterCategoryTranslationsRequest,
} from "../../api/team/list-help-center-category-translations";
export function useListHelpCenterCategoryTranslations(
  input: ListHelpCenterCategoryTranslationsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterCategoryTranslationsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.categoryId),
  });
}
