import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { apiOrigin } from "../../core/api-origin";
import { useArchiveConversation } from "../../hooks/team/use-archive-conversation";
import { useAssignConversation } from "../../hooks/team/use-assign-conversation";
import { useBlockConversationIp } from "../../hooks/team/use-block-conversation-ip";
import { useBlockUser } from "../../hooks/team/use-block-user";
import { useGetConversationIpBlock } from "../../hooks/team/use-get-conversation-ip-block";
import { useUnblockConversationIp } from "../../hooks/team/use-unblock-conversation-ip";
import { useEndConversation } from "../../hooks/team/use-end-conversation";
import { useGetUser } from "../../hooks/team/use-get-user";
import { useRestoreConversationFromSpam } from "../../hooks/team/use-restore-conversation-from-spam";
import { useSetConversationStatus } from "../../hooks/team/use-set-conversation-status";
import { useUnarchiveConversation } from "../../hooks/team/use-unarchive-conversation";
import { useUnblockUser } from "../../hooks/team/use-unblock-user";

import { useTeamRuntime } from "../../team/runtime";

import type { ConversationHeaderProps } from "./parts/conversation-header";

export function useConversationHeader({
  workspaceId,
  conversation,
}: ConversationHeaderProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const queryClient = useQueryClient();
  const status = useSetConversationStatus(team.viewer);
  const assign = useAssignConversation(team.viewer);
  const end = useEndConversation(team.viewer);
  const restore = useRestoreConversationFromSpam(team.viewer);
  const block = useBlockUser(team.viewer);
  const unblock = useUnblockUser(team.viewer);
  const blockIp = useBlockConversationIp(team.viewer);
  const unblockIp = useUnblockConversationIp(team.viewer);
  const archive = useArchiveConversation(team.viewer);
  const unarchive = useUnarchiveConversation(team.viewer);
  const offerSolution = useMutation({
    mutationFn: async () => {
      if (!conversation) return;
      const res = await fetch(
        `${apiOrigin()}/api/quills/${encodeURIComponent(workspaceId)}/conversations/${encodeURIComponent(conversation.id)}/offer-solution`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      if (!res.ok) throw new Error(`Offer solution failed (${res.status})`);
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["quills"] });
    },
  });
  const changes = [
    status,
    assign,
    end,
    restore,
    block,
    unblock,
    blockIp,
    unblockIp,
    archive,
    unarchive,
  ];
  const sender = {
    workspaceId,
    principalId: conversation?.visitorPrincipalId ?? "",
  };
  // An anonymous visitor has no profile: the menu then offers no blocking.
  const profile = useGetUser(
    { param: { ...sender, workspaceId: conversation ? workspaceId : "" } },
    team.viewer,
  ).data;
  const param = { workspaceId, conversationId: conversation?.id ?? "" };
  // The sender's address, kept 90 days, can be blocked for 30 days (an anonymous visitor too).
  const ip = useGetConversationIpBlock(
    { param: { ...param, workspaceId: conversation ? workspaceId : "" } },
    team.viewer,
  ).data;
  const locked =
    !team.permissions.update ||
    changes.some((m) => m.isPending) ||
    offerSolution.isPending;
  const reset = () => {
    for (const change of changes) change.reset();
    offerSolution.reset();
  };
  const spam = conversation?.endReason === "spam";
  const name =
    conversation?.visitorName ??
    conversation?.visitorEmail ??
    t("team-conversations.unknown");
  return {
    t,
    team,
    status,
    assign,
    end,
    restore,
    block,
    unblock,
    blockIp,
    unblockIp,
    archive,
    unarchive,
    offerSolution,
    changes,
    sender,
    profile,
    param,
    ip,
    locked,
    reset,
    spam,
    name,
  };
}
