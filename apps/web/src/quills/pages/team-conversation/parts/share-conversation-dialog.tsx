import { UserPlus } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useListConversationShares } from "../../../hooks/team/use-list-conversation-shares";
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

function useShareDialogState(
  {
    workspaceId,
    conversationId,
    open,
    people,
    myPrincipalId,
  }: ShareConversationDialogProps,
  failMessage: string,
) {
  const team = useTeamRuntime();
  const shares = useListConversationShares(
    { param: { workspaceId: open ? workspaceId : "", conversationId } },
    team.viewer,
  );
  const addShare = useShareConversation(team.viewer);
  const revokeShare = useRevokeConversationShare(team.viewer);
  const candidates = people.filter((person) => person.id !== myPrincipalId);
  const [selectedId, setSelectedId] = useState(candidates[0]?.id ?? "");
  const [canReply, setCanReply] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const activeId = selectedId || candidates[0]?.id || "";
  const failToast = () => toast.error(failMessage);
  return {
    shares,
    candidateItems: candidates.map((p) => ({ value: p.id, label: p.name })),
    nameById: new Map(people.map((p) => [p.id, p.name])),
    activeId,
    setSelectedId,
    canReply,
    setCanReply,
    revokingId,
    adding: addShare.isPending,
    handleAdd: () =>
      addShare.mutate(
        {
          param: { workspaceId, conversationId },
          json: { principalId: activeId, canReply },
        },
        { onError: failToast },
      ),
    handleRevoke: (shareId: string) => {
      setRevokingId(shareId);
      revokeShare.mutate(
        { param: { workspaceId, conversationId, shareId } },
        { onError: failToast, onSettled: () => setRevokingId(null) },
      );
    },
  };
}

/** Owner-only sharing dialog for private mailbox conversations (#301). */
export function ShareConversationDialog(props: ShareConversationDialogProps) {
  const { t } = useTranslation("quills");
  const selectId = useId();
  const state = useShareDialogState(
    props,
    t("team-conversations.problem.failed"),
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
                  {t("team-conversations.mailbox.shareTeammate")}
                </Label>
                <Select
                  items={state.candidateItems}
                  value={state.activeId}
                  onValueChange={(value) => {
                    if (value) state.setSelectedId(value);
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
                  disabled={!state.activeId}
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
