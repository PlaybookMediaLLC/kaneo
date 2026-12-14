import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createOperatorThread,
  type CreateOperatorThreadRequest,
  type CreateOperatorThreadResponse,
} from "../../api/team/create-operator-thread";
export function useCreateOperatorThread(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateOperatorThreadResponse,
    PortalProblem,
    CreateOperatorThreadRequest
  >({
    mutationFn: (input) => createOperatorThread(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listOperatorThreads",
        ),
      });
    },
  });
}
