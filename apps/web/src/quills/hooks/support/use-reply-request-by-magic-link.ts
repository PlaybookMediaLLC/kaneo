import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PortalProblem, Viewer } from "../../core/types";
import { quillsOperationKey } from "../../api/keys";
import {
  replyRequestByMagicLink,
  type ReplyRequestByMagicLinkRequest,
  type ReplyRequestByMagicLinkResponse,
} from "../../api/support/reply-request-by-magic-link";
export function useReplyRequestByMagicLink(viewer: Viewer) {
  const queryClient = useQueryClient();
  return useMutation<
    ReplyRequestByMagicLinkResponse,
    PortalProblem,
    ReplyRequestByMagicLinkRequest
  >({
    mutationFn: (input) => replyRequestByMagicLink(input),
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({
        queryKey: quillsOperationKey(
          input.param.workspace,
          viewer,
          "support",
          "getRequestByMagicLink",
        ),
      });
    },
  });
}
