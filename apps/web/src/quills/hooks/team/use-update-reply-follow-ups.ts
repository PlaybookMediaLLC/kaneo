import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { getReplyFollowUpsQuery } from "../../api/team/get-reply-follow-ups";
import { quillsOperationKey } from "../../api/keys";
import {
  updateReplyFollowUps,
  type UpdateReplyFollowUpsRequest,
  type UpdateReplyFollowUpsResponse,
} from "../../api/team/update-reply-follow-ups";
export function useUpdateReplyFollowUps(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateReplyFollowUpsResponse,
    PortalProblem,
    UpdateReplyFollowUpsRequest
  >({
    mutationFn: (input) => updateReplyFollowUps(input),
    onSettled: async (data, error, input) => {
      if (data) {
        const query = getReplyFollowUpsQuery({ param: input.param }, viewer);
        await queryClient.cancelQueries({ queryKey: query.queryKey });
        queryClient.setQueriesData<UpdateReplyFollowUpsResponse | null>(
          { queryKey: query.queryKey, exact: true },
          (current) =>
            current && current.version <= data.version ? data : undefined,
        );
      }
      if (error && error.kind !== "conflict") return;
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "getReplyFollowUps",
        ),
      });
    },
  });
}
