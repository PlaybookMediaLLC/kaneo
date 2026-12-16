import { useQuery } from "@tanstack/react-query";
import type { Viewer } from "../../core/types";
import {
  getReplyFollowUpsQuery,
  type GetReplyFollowUpsRequest,
} from "../../api/team/get-reply-follow-ups";
export function useGetReplyFollowUps(
  input: GetReplyFollowUpsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...getReplyFollowUpsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}
