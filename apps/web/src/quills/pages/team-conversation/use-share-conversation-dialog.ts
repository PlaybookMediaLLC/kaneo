import { useState } from "react";
import { useListConversationShares } from "../../hooks/team/use-list-conversation-shares";
import { useListTeams } from "../../hooks/team/use-list-teams";
import { useRevokeConversationShare } from "../../hooks/team/use-revoke-conversation-share";
import { useShareConversation } from "../../hooks/team/use-share-conversation";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import type { Teammate } from "../team-conversations/conversation-list";

export interface ShareDialogInput {
  workspaceId: string;
  conversationId: string;
  open: boolean;
  people: readonly Teammate[];
  myPrincipalId: string | null;
}

function buildShareTargets(
  people: readonly Teammate[],
  myPrincipalId: string | null,
  workspaceTeams: ReadonlyArray<{ id: string; name: string }>,
  teamPrefix: string,
) {
  const candidates = people.filter((person) => person.id !== myPrincipalId);
  const candidateItems = [
    ...candidates.map((p) => ({ value: `principal:${p.id}`, label: p.name })),
    ...workspaceTeams.map((item) => ({
      value: `team:${item.id}`,
      label: `${teamPrefix}: ${item.name}`,
    })),
  ];
  const nameById = new Map<string, string | null>([
    ...people.map((p) => [p.id, p.name] as const),
    ...workspaceTeams.map(
      (item) => [item.id, `${teamPrefix}: ${item.name}`] as const,
    ),
  ]);
  return { candidateItems, nameById };
}

function useShareMutations(
  workspaceId: string,
  conversationId: string,
  failMessage: string,
) {
  const team = useTeamRuntime();
  const addShare = useShareConversation(team.viewer);
  const revokeShare = useRevokeConversationShare(team.viewer);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const failToast = () => toast.error(failMessage);
  return {
    revokingId,
    adding: addShare.isPending,
    handleAdd: (activeTarget: string, canReply: boolean) => {
      const isTeam = activeTarget.startsWith("team:");
      const id = activeTarget.replace(/^(?:principal|team):/, "");
      if (!id) return;
      addShare.mutate(
        {
          param: { workspaceId, conversationId },
          json: isTeam
            ? { teamId: id, canReply }
            : { principalId: id, canReply },
        },
        { onError: failToast },
      );
    },
    handleRevoke: (shareId: string) => {
      setRevokingId(shareId);
      revokeShare.mutate(
        { param: { workspaceId, conversationId, shareId } },
        { onError: failToast, onSettled: () => setRevokingId(null) },
      );
    },
  };
}

export function useShareDialogState(
  props: ShareDialogInput,
  failMessage: string,
  teamPrefix: string,
) {
  const { workspaceId, conversationId, open, people, myPrincipalId } = props;
  const team = useTeamRuntime();
  const activeWs = open ? workspaceId : "";
  const shares = useListConversationShares(
    { param: { workspaceId: activeWs, conversationId } },
    team.viewer,
  );
  const teamsQuery = useListTeams(
    { param: { workspaceId: activeWs } },
    team.viewer,
  );
  const { candidateItems, nameById } = buildShareTargets(
    people,
    myPrincipalId,
    teamsQuery.data?.teams ?? [],
    teamPrefix,
  );
  const [selectedTarget, setSelectedTarget] = useState(
    candidateItems[0]?.value ?? "",
  );
  const [canReply, setCanReply] = useState(false);
  const activeTarget = selectedTarget || candidateItems[0]?.value || "";
  const mutations = useShareMutations(workspaceId, conversationId, failMessage);
  return {
    shares,
    candidateItems,
    nameById,
    activeTarget,
    setSelectedTarget,
    canReply,
    setCanReply,
    revokingId: mutations.revokingId,
    adding: mutations.adding,
    handleAdd: () => mutations.handleAdd(activeTarget, canReply),
    handleRevoke: mutations.handleRevoke,
  };
}
