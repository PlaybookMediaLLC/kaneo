import { RefreshCw, Unplug } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListMailboxesResponse } from "../../../api/team/list-mailboxes";
import { Button, Switch } from "../../../ui/upstream";

type MailboxItem = ListMailboxesResponse["items"][number];

export interface MailboxRowActionsProps {
  mailbox: MailboxItem;
  canEdit: boolean;
  onToggleAi: (enabled: boolean) => void;
  aiPending: boolean;
  onSync: () => void;
  syncPending: boolean;
  onReconnect: () => void;
  reconnectPending: boolean;
  onDisconnectClick: () => void;
}

/** Action bar for one connected mailbox row (AI toggle on shared mailboxes, sync, reconnect, disconnect). */
export function MailboxRowActions({
  mailbox,
  canEdit,
  onToggleAi,
  aiPending,
  onSync,
  syncPending,
  onReconnect,
  reconnectPending,
  onDisconnectClick,
}: MailboxRowActionsProps) {
  const { t } = useTranslation("quills");
  if (!canEdit) return null;
  const active = mailbox.status !== "disconnected";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {mailbox.accountKind === "shared" ? (
        <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Switch
            checked={mailbox.aiEnabled}
            disabled={aiPending}
            aria-label={t("settings-conversations.email.mailboxes.aiEnabled")}
            onCheckedChange={onToggleAi}
          />
          {t("settings-conversations.email.mailboxes.aiEnabled")}
        </label>
      ) : null}
      {active ? (
        <Button
          variant="outline"
          size="sm"
          loading={syncPending}
          onClick={onSync}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {t("settings-conversations.email.mailboxes.syncNow")}
        </Button>
      ) : null}
      {mailbox.provider !== "imap" ? (
        <Button
          variant="outline"
          size="sm"
          loading={reconnectPending}
          onClick={onReconnect}
        >
          {t("settings-conversations.email.mailboxes.reconnect")}
        </Button>
      ) : null}
      {active ? (
        <Button variant="outline" size="sm" onClick={onDisconnectClick}>
          <Unplug className="size-3.5" aria-hidden="true" />
          {t("settings-conversations.email.mailboxes.disconnect")}
        </Button>
      ) : null}
    </div>
  );
}
