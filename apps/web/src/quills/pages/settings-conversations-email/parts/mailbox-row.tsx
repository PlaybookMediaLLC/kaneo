import { Lock, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListMailboxesResponse } from "../../../api/team/list-mailboxes";
import { useDisconnectMailbox } from "../../../hooks/team/use-disconnect-mailbox";
import { useReconnectMailbox } from "../../../hooks/team/use-reconnect-mailbox";
import { useTriggerMailboxSync } from "../../../hooks/team/use-trigger-mailbox-sync";
import { useUpdateMailbox } from "../../../hooks/team/use-update-mailbox";
import { useTeamRuntime } from "../../../team/runtime";
import {
  ConfirmDialog,
  SettingsRow,
  StatusBadge,
  toast,
  type StatusTone,
} from "../../../ui/upstream";
import { MailboxRowActions } from "./mailbox-row-actions";
import { MailboxSettingsDialog } from "./mailbox-settings-dialog";

export type MailboxItem = ListMailboxesResponse["items"][number];

export interface MailboxRowProps {
  workspaceId: string;
  mailbox: MailboxItem;
}

const statusTones: Record<string, StatusTone> = {
  active: "success",
  degraded: "warning",
  stalled: "warning",
  error: "destructive",
  disconnected: "neutral",
};

const statusKeys: Record<string, string> = {
  active: "settings-conversations.email.mailboxes.status.active",
  degraded: "settings-conversations.email.mailboxes.status.degraded",
  stalled: "settings-conversations.email.mailboxes.status.stalled",
  error: "settings-conversations.email.mailboxes.status.error",
  disconnected: "settings-conversations.email.mailboxes.status.disconnected",
};

function renderMailboxBadges(mailbox: MailboxItem, t: (k: string) => string) {
  const isShared = mailbox.accountKind === "shared";
  return (
    <span className="inline-flex items-center gap-1.5">
      <StatusBadge tone="neutral">
        {isShared ? (
          <Users className="size-3" aria-hidden="true" />
        ) : (
          <Lock className="size-3" aria-hidden="true" />
        )}
        {t(
          isShared
            ? "settings-conversations.email.mailboxes.shared"
            : "settings-conversations.email.mailboxes.private",
        )}
      </StatusBadge>
      <StatusBadge tone={statusTones[mailbox.status] ?? "neutral"}>
        {t(
          statusKeys[mailbox.status] ??
            "settings-conversations.email.mailboxes.status.active",
        )}
      </StatusBadge>
    </span>
  );
}

/** One connected mailbox row with health status, AI toggle (shared only), sync, alerts settings, reconnect, and safe disconnect. */
export function MailboxRow({ workspaceId, mailbox }: MailboxRowProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const sync = useTriggerMailboxSync(team.viewer);
  const reconnect = useReconnectMailbox(team.viewer);
  const disconnect = useDisconnectMailbox(team.viewer);
  const update = useUpdateMailbox(team.viewer);
  const [confirming, setConfirming] = useState(false);
  const [configuring, setConfiguring] = useState(false);
  const param = { workspaceId, mailboxId: mailbox.id };
  const isShared = mailbox.accountKind === "shared";
  const canEdit = isShared
    ? team.permissions.manageSettings
    : team.permissions.update;
  const onError = () => toast.error(t("settings-conversations.email.failed"));

  return (
    <>
      <SettingsRow
        title={mailbox.displayName || mailbox.emailAddress}
        description={
          isShared
            ? mailbox.emailAddress
            : `${mailbox.emailAddress} · ${t("settings-conversations.email.mailboxes.aiPrivateNote")}`
        }
        badge={renderMailboxBadges(mailbox, t)}
      >
        <MailboxRowActions
          mailbox={mailbox}
          canEdit={canEdit}
          aiPending={update.isPending}
          onToggleAi={(aiEnabled) =>
            update.mutate({ param, json: { aiEnabled } }, { onError })
          }
          syncPending={sync.isPending}
          onSync={() =>
            sync.mutate(
              { param },
              {
                onSuccess: () =>
                  toast.success(
                    t("settings-conversations.email.mailboxes.syncQueued"),
                  ),
                onError,
              },
            )
          }
          reconnectPending={reconnect.isPending}
          onReconnect={() =>
            reconnect.mutate(
              { param },
              {
                onSuccess: (res) => window.location.assign(res.authUrl),
                onError,
              },
            )
          }
          onConfigureClick={() => setConfiguring(true)}
          onDisconnectClick={() => setConfirming(true)}
        />
      </SettingsRow>
      <MailboxSettingsDialog
        workspaceId={workspaceId}
        mailbox={mailbox}
        open={configuring}
        onOpenChange={setConfiguring}
      />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("settings-conversations.email.mailboxes.disconnectTitle", {
          email: mailbox.emailAddress,
        })}
        description={t("settings-conversations.email.mailboxes.disconnectText")}
        confirmLabel={t(
          "settings-conversations.email.mailboxes.disconnectConfirm",
        )}
        pending={disconnect.isPending}
        onConfirm={() =>
          disconnect.mutate(
            { param },
            {
              onSuccess: () => {
                setConfirming(false);
                toast.success(
                  t("settings-conversations.email.mailboxes.disconnected"),
                );
              },
              onError,
            },
          )
        }
      />
    </>
  );
}
