import { useTranslation } from "react-i18next";
import type { MailboxItem } from "./mailbox-row";

export interface MailboxHealthSummaryProps {
  mailbox: MailboxItem;
}

export function MailboxHealthSummary({ mailbox }: MailboxHealthSummaryProps) {
  const { t } = useTranslation("quills");
  const never = t("settings-conversations.email.mailboxes.never");
  return (
    <div className="space-y-1 rounded-md border border-border bg-muted/40 p-3 text-xs">
      <div className="flex justify-between gap-2">
        <span className="text-muted-foreground">
          {t("settings-conversations.email.mailboxes.lastSynced")}
        </span>
        <span>
          {mailbox.lastSyncedAt
            ? new Date(mailbox.lastSyncedAt).toLocaleString()
            : never}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-muted-foreground">
          {t("settings-conversations.email.mailboxes.lastInbound")}
        </span>
        <span>
          {mailbox.lastInboundAt
            ? new Date(mailbox.lastInboundAt).toLocaleString()
            : never}
        </span>
      </div>
      {mailbox.lastErrorCode ? (
        <div className="flex justify-between gap-2 text-destructive">
          <span>{t("settings-conversations.email.mailboxes.lastError")}</span>
          <span>
            {t("settings-conversations.email.mailboxes.errorCount", {
              code: mailbox.lastErrorCode,
              count: mailbox.consecutiveFailures,
            })}
          </span>
        </div>
      ) : null}
    </div>
  );
}
