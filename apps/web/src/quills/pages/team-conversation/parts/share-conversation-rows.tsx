import { Lock, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListConversationSharesResponse } from "../../../api/team/list-conversation-shares";
import { Button, StatusBadge } from "../../../ui/upstream";

export interface ShareConversationRowsProps {
  loading: boolean;
  hasError: boolean;
  items: ListConversationSharesResponse["items"];
  nameById: ReadonlyMap<string, string | null>;
  revokingId: string | null;
  onRevoke: (shareId: string) => void;
}

function renderShareItem(opts: {
  item: ListConversationSharesResponse["items"][number];
  nameById: ReadonlyMap<string, string | null>;
  revokingId: string | null;
  t: (k: string) => string;
  onRevoke: (shareId: string) => void;
}) {
  const { item, nameById, revokingId, t, onRevoke } = opts;
  return (
    <div
      key={item.id}
      className="flex items-center justify-between gap-2 text-sm"
    >
      <span className="truncate">
        {(item.principalId && nameById.get(item.principalId)) ||
          (item.teamId && nameById.get(item.teamId)) ||
          item.principalId ||
          item.teamId}
      </span>
      <div className="flex items-center gap-2">
        <StatusBadge tone="neutral">
          {t(
            item.canReply
              ? "team-conversations.mailbox.shareCanReplyBadge"
              : "team-conversations.mailbox.shareReadOnly",
          )}
        </StatusBadge>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={revokingId !== null && revokingId !== item.id}
          loading={revokingId === item.id}
          onClick={() => onRevoke(item.id)}
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          {t("team-conversations.mailbox.shareRevoke")}
        </Button>
      </div>
    </div>
  );
}

/** Existing share grants list with loading, error, empty, and per-row revoke states. */
export function ShareConversationRows({
  loading,
  hasError,
  items,
  nameById,
  revokingId,
  onRevoke,
}: ShareConversationRowsProps) {
  const { t } = useTranslation("quills");
  if (loading) {
    return <p className="text-xs text-muted-foreground">{t("core.loading")}</p>;
  }
  if (hasError) {
    return (
      <p role="alert" className="text-xs text-destructive">
        {t("team-conversations.problem.failed")}
      </p>
    );
  }
  if (!items.length) {
    return (
      <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="size-3.5" aria-hidden="true" />
        {t("team-conversations.mailbox.shareEmpty")}
      </p>
    );
  }
  return (
    <>
      {items.map((item) =>
        renderShareItem({ item, nameById, revokingId, t, onRevoke }),
      )}
    </>
  );
}
