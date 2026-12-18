import { UserPlus } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useListConversationShares } from "../../../hooks/team/use-list-conversation-shares";
import { useListTeams } from "../../../hooks/team/use-list-teams";
import { useRevokeConversationShare } from "../../../hooks/team/use-revoke-conversation-share";
import { useShareConversation } from "../../../hooks/team/use-share-conversation";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  toast,
} from "../../../ui/upstream";
import type { Teammate } from "../../team-conversations/conversation-list";
import { ShareConversationRows } from "./share-conversation-rows";

export interface ShareConversationDialogProps {
  workspaceId: string;
  conversationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

function useShareDialogState(
  props: ShareConversationDialogProps,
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

/** Owner-only sharing dialog for private mailbox conversations supporting teammates and teams (#301). */
export function ShareConversationDialog(props: ShareConversationDialogProps) {
  const { t } = useTranslation("quills");
  const selectId = useId();
  const state = useShareDialogState(
    props,
    t("team-conversations.problem.failed"),
    t("team-conversations.mailbox.shareTeamPrefix"),
  );

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            {t("team-conversations.mailbox.shareTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("team-conversations.mailbox.shareDescription")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-6 pb-6">
          {state.candidateItems.length > 0 ? (
            <div className="space-y-2">
              <div className="grid gap-1">
                <Label
                  htmlFor={selectId}
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t("team-conversations.mailbox.shareTeammateOrTeam")}
                </Label>
                <Select
                  items={state.candidateItems}
                  value={state.activeTarget}
                  onValueChange={(value) => {
                    if (value) state.setSelectedTarget(value);
                  }}
                >
                  <SelectTrigger id={selectId} size="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {state.candidateItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-normal text-muted-foreground">
                  <Switch
                    checked={state.canReply}
                    aria-label={t("team-conversations.mailbox.shareCanReply")}
                    onCheckedChange={state.setCanReply}
                  />
                  {t("team-conversations.mailbox.shareCanReply")}
                </Label>
                <Button
                  type="button"
                  size="sm"
                  disabled={!state.activeTarget}
                  loading={state.adding}
                  onClick={state.handleAdd}
                >
                  <UserPlus className="size-3.5" aria-hidden="true" />
                  {t("team-conversations.mailbox.shareAdd")}
                </Button>
              </div>
            </div>
          ) : null}
          <div className="space-y-2 border-t border-border pt-3">
            <ShareConversationRows
              loading={state.shares.isPending}
              hasError={Boolean(state.shares.error)}
              items={state.shares.data?.items ?? []}
              nameById={state.nameById}
              revokingId={state.revokingId}
              onRevoke={state.handleRevoke}
            />
          </div>
        </div>
      </DialogPopup>
    </Dialog>
  );
}
