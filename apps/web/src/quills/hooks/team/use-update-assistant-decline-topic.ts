import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateAssistantDeclineTopic,
  type UpdateAssistantDeclineTopicRequest,
  type UpdateAssistantDeclineTopicResponse,
} from "../../api/team/update-assistant-decline-topic";
export function useUpdateAssistantDeclineTopic(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateAssistantDeclineTopicResponse,
    PortalProblem,
    UpdateAssistantDeclineTopicRequest
  >({
    mutationFn: (input) => updateAssistantDeclineTopic(input),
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
