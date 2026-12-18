import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  listHelpCenterReviewQueueQuery,
  type ListHelpCenterReviewQueueRequest,
} from "../../api/team/list-help-center-review-queue";
export function useListHelpCenterReviewQueue(
  input: ListHelpCenterReviewQueueRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listHelpCenterReviewQueueQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
