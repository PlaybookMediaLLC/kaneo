import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quillsOperationKey } from "../../api/keys";
import {
  createDeclineTopic,
  deleteDeclineTopic,
  listDeclineTopicsQuery,
  updateDeclineTopic,
  type CreateDeclineTopicRequest,
  type CreateDeclineTopicResponse,
  type DeleteDeclineTopicRequest,
  type DeleteDeclineTopicResponse,
  type ListDeclineTopicsRequest,
  type UpdateDeclineTopicRequest,
  type UpdateDeclineTopicResponse,
} from "../../api/team/decline-topics";
import type { PortalProblem, Viewer } from "../../core/types";

export function useListDeclineTopics(
  input: ListDeclineTopicsRequest,
  viewer: Viewer,
) {
  return useQuery({
    ...listDeclineTopicsQuery(input, viewer),
    enabled: Boolean(input.param.workspaceId),
  });
}

export function useCreateDeclineTopic(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateDeclineTopicResponse,
    PortalProblem,
    CreateDeclineTopicRequest
  >({
    mutationFn: (input) => createDeclineTopic(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listDeclineTopics",
        ),
      });
    },
  });
}

export function useUpdateDeclineTopic(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateDeclineTopicResponse,
    PortalProblem,
    UpdateDeclineTopicRequest
  >({
    mutationFn: (input) => updateDeclineTopic(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listDeclineTopics",
        ),
      });
    },
  });
}

export function useDeleteDeclineTopic(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteDeclineTopicResponse,
    PortalProblem,
    DeleteDeclineTopicRequest
  >({
    mutationFn: (input) => deleteDeclineTopic(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listDeclineTopics",
        ),
      });
    },
  });
}
