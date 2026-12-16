import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  applyMacro,
  type ApplyMacroRequest,
  type ApplyMacroResponse,
} from "../../api/team/apply-macro";
export function useApplyMacro(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<ApplyMacroResponse, PortalProblem, ApplyMacroRequest>({
    mutationFn: (input) => applyMacro(input),
    onSuccess: async (_data, input) => {
      await Promise.all(
        [
          "getConversation",
          "listConversationMessages",
          "listConversations",
          "getTeamCounts",
        ].map((operation) =>
          queryClient.invalidateQueries({
            queryKey: quillsOperationKey(
              input.param.workspaceId,
              viewer,
              "team",
              operation,
            ),
          }),
        ),
      );
    },
  });
}
