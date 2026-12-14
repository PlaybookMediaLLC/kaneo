import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteAssistantDeclineTopic,
  type DeleteAssistantDeclineTopicRequest,
  type DeleteAssistantDeclineTopicResponse,
} from "../../api/team/delete-assistant-decline-topic";
export function useDeleteAssistantDeclineTopic(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteAssistantDeclineTopicResponse,
    PortalProblem,
    DeleteAssistantDeclineTopicRequest
  >({
    mutationFn: (input) => deleteAssistantDeclineTopic(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listAssistantDeclineTopics",
        ),
      });
    },
  });
}
