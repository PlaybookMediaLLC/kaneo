import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createSupportProduct,
  type CreateSupportProductRequest,
  type CreateSupportProductResponse,
} from "../../api/team/create-support-product";
export function useCreateSupportProduct(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateSupportProductResponse,
    PortalProblem,
    CreateSupportProductRequest
  >({
    mutationFn: (input) => createSupportProduct(input),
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
