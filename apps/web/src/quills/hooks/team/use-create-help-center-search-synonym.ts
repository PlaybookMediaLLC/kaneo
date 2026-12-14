import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createHelpCenterSearchSynonym,
  type CreateHelpCenterSearchSynonymRequest,
  type CreateHelpCenterSearchSynonymResponse,
} from "../../api/team/create-help-center-search-synonym";
export function useCreateHelpCenterSearchSynonym(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateHelpCenterSearchSynonymResponse,
    PortalProblem,
    CreateHelpCenterSearchSynonymRequest
  >({
    mutationFn: (input) => createHelpCenterSearchSynonym(input),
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
