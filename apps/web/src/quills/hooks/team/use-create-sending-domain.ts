import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  createSendingDomain,
  type CreateSendingDomainRequest,
  type CreateSendingDomainResponse,
} from "../../api/team/create-sending-domain";
export function useCreateSendingDomain(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    CreateSendingDomainResponse,
    PortalProblem,
    CreateSendingDomainRequest
  >({
    mutationFn: (input) => createSendingDomain(input),
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getEmailChannelConfig",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "listSendingDomains",
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: quillsOperationKey(
            input.param.workspaceId,
            viewer,
            "team",
            "getSetupState",
          ),
        }),
      ]);
    },
  });
}
