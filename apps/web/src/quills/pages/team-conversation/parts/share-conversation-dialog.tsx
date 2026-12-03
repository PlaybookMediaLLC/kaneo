import { UserPlus } from "lucide-react";
import { useState } from "react";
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

/** Owner-only sharing dialog for private mailbox conversations (#301). */
export function ShareConversationDialog({
  workspaceId,
  conversationId,
  open,
  onOpenChange,
  people,
  myPrincipalId,
}: ShareConversationDialogProps) {
  const { t } = useTranslation("quills");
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
  const nameById = new Map(people.map((p) => [p.id, p.name]));
  const activeId = selectedId || candidates[0]?.id || "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
          {candidates.length > 0 ? (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-muted-foreground">
                {t("team-conversations.mailbox.shareTeammate")}
                <select
                  value={activeId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground"
                >
                  {candidates.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch
                    checked={canReply}
                    aria-label={t("team-conversations.mailbox.shareCanReply")}
                    onCheckedChange={setCanReply}
                  />
                  {t("team-conversations.mailbox.shareCanReply")}
                </label>
                <Button
                  type="button"
                  size="sm"
                  disabled={!activeId}
                  loading={addShare.isPending}
                  onClick={() =>
                    addShare.mutate(
                      {
                        param: { workspaceId, conversationId },
                        json: { principalId: activeId, canReply },
                      },
                      {
                        onError: () =>
                          toast.error(t("team-conversations.problem.failed")),
                      },
                    )
                  }
                >
                  <UserPlus className="size-3.5" aria-hidden="true" />
                  {t("team-conversations.mailbox.shareAdd")}
                </Button>
              </div>
            </div>
          ) : null}
          <div className="space-y-2 border-t border-border pt-3">
            <ShareConversationRows
              loading={shares.isPending}
              hasError={Boolean(shares.error)}
              items={shares.data?.items ?? []}
              nameById={nameById}
              revokingId={revokingId}
              onRevoke={(shareId) => {
                setRevokingId(shareId);
                revokeShare.mutate(
                  { param: { workspaceId, conversationId, shareId } },
                  {
                    onError: () =>
                      toast.error(t("team-conversations.problem.failed")),
                    onSettled: () => setRevokingId(null),
                  },
                );
              }}
            />
          </div>
        </div>
      </DialogPopup>
    </Dialog>
  );
}
