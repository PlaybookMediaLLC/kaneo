import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterArticleFeedbackReasonsQuery,
  type ListHelpCenterArticleFeedbackReasonsRequest,
} from "../../api/team/list-help-center-article-feedback-reasons";
export function useListHelpCenterArticleFeedbackReasons(
  input: ListHelpCenterArticleFeedbackReasonsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterArticleFeedbackReasonsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId && input.param.articleId),
  });
}
