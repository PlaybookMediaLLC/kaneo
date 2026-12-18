import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  updateSupportProduct,
  type UpdateSupportProductRequest,
  type UpdateSupportProductResponse,
} from "../../api/team/update-support-product";
export function useUpdateSupportProduct(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    UpdateSupportProductResponse,
    PortalProblem,
    UpdateSupportProductRequest
  >({
    mutationFn: (input) => updateSupportProduct(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listTickets",
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listConversationViews",
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspaceId,
          viewer,
          "team",
          "listSupportProducts",
        ),
      });
    },
  });
}
