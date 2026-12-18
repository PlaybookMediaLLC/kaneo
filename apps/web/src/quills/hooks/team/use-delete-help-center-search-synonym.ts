import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  deleteHelpCenterSearchSynonym,
  type DeleteHelpCenterSearchSynonymRequest,
  type DeleteHelpCenterSearchSynonymResponse,
} from "../../api/team/delete-help-center-search-synonym";
export function useDeleteHelpCenterSearchSynonym(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    DeleteHelpCenterSearchSynonymResponse,
    PortalProblem,
    DeleteHelpCenterSearchSynonymRequest
  >({
    mutationFn: (input) => deleteHelpCenterSearchSynonym(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listHelpCenterSearchSynonyms",
        ),
      });
    },
  });
}
