import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createAssistantDeclineTopic,
  type CreateAssistantDeclineTopicRequest,
  type CreateAssistantDeclineTopicResponse,
} from "../../api/team/create-assistant-decline-topic";
export function useCreateAssistantDeclineTopic(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateAssistantDeclineTopicResponse,
    PortalProblem,
    CreateAssistantDeclineTopicRequest
  >({
    mutationFn: (input) => createAssistantDeclineTopic(input),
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
