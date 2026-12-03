import { Lock, Share2, Star } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../ui/inbox/icon-button";
import { StatusBadge } from "../../../ui/upstream";
import type { Teammate } from "../../team-conversations/conversation-list";
import { ShareConversationDialog } from "./share-conversation-dialog";

export interface MailboxThreadActionsProps {
  workspaceId: string;
  conversationId: string;
  isStarred?: boolean;
  visibility?: "shared" | "private";
  ownerPrincipalId?: string | null;
  myPrincipalId: string | null;
  people: readonly Teammate[];
  disabled?: boolean;
  onToggleStar: (next: boolean) => void;
}

/** Star toggle, non-color-only Private badge, and owner-only Share dialog trigger for a thread. */
export function MailboxThreadActions({
  workspaceId,
  conversationId,
  isStarred = false,
  visibility = "shared",
  ownerPrincipalId,
  myPrincipalId,
  people,
  disabled,
  onToggleStar,
}: MailboxThreadActionsProps) {
  const { t } = useTranslation("quills");
  const [shareOpen, setShareOpen] = useState(false);
  const isPrivate = visibility === "private";
  const canShare =
    isPrivate && Boolean(myPrincipalId && ownerPrincipalId === myPrincipalId);

  return (
    <>
      {isPrivate ? (
        <StatusBadge tone="neutral">
          <Lock className="size-3" aria-hidden="true" />
          {t("team-conversations.mailbox.privateBadge")}
        </StatusBadge>
      ) : null}
      <IconButton
        disabled={disabled}
        aria-pressed={isStarred}
        label={t(
          isStarred
            ? "team-conversations.mailbox.unstar"
            : "team-conversations.mailbox.star",
        )}
        onClick={() => onToggleStar(!isStarred)}
      >
        <Star
          aria-hidden="true"
          className={isStarred ? "fill-current text-foreground" : undefined}
        />
      </IconButton>
      {canShare ? (
        <>
          <IconButton
            disabled={disabled}
            label={t("team-conversations.mailbox.share")}
            onClick={() => setShareOpen(true)}
          >
            <Share2 aria-hidden="true" />
          </IconButton>
          <ShareConversationDialog
            workspaceId={workspaceId}
            conversationId={conversationId}
            open={shareOpen}
            onOpenChange={setShareOpen}
            people={people}
            myPrincipalId={myPrincipalId}
          />
        </>
      ) : null}
    </>
  );
}
