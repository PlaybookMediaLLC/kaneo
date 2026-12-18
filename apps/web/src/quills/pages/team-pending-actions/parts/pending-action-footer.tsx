import { Link } from "@tanstack/react-router";
import { Check, ExternalLink, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { teamHref } from "../../../team/team-href";
import { Button, CardFooter } from "../../../ui/upstream";
import type { PendingActionItem } from "../pending-action.type";

export interface PendingActionFooterProps {
  workspaceId: string;
  action: PendingActionItem;
  isProposed: boolean;
  canDecide: boolean;
  rejecting: boolean;
  showConversationLink: boolean;
  deciding: boolean;
  formattedExpiresAt: string;
  onStartReject: () => void;
  onApprove: (actionId: string) => Promise<void>;
}

/** Footer with expiration, source conversation link, and approve/reject controls. */
export function PendingActionFooter({
  workspaceId,
  action,
  isProposed,
  canDecide,
  rejecting,
  showConversationLink,
  deciding,
  formattedExpiresAt,
  onStartReject,
  onApprove,
}: PendingActionFooterProps) {
  const { t } = useTranslation("quills");

  return (
    <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        {isProposed ? (
          <span>
            {t("ai-studio.pendingActions.expiresAt", {
              time: formattedExpiresAt,
            })}
          </span>
        ) : null}
        {showConversationLink && action.conversationId ? (
          <Link
            to={teamHref(
              workspaceId,
              `/conversations/${encodeURIComponent(action.conversationId)}`,
            )}
            className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
          >
            <ExternalLink className="size-3" aria-hidden="true" />
            {t("ai-studio.pendingActions.openConversation")}
          </Link>
        ) : null}
      </div>
      {isProposed && canDecide && !rejecting ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={deciding}
            onClick={onStartReject}
          >
            <X className="size-3.5" aria-hidden="true" />
            {t("ai-studio.pendingActions.reject")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={deciding}
            onClick={() => void onApprove(action.id)}
          >
            <Check className="size-3.5" aria-hidden="true" />
            {deciding
              ? t("ai-studio.pendingActions.approving")
              : t("ai-studio.pendingActions.approve")}
          </Button>
        </div>
      ) : null}
    </CardFooter>
  );
}
