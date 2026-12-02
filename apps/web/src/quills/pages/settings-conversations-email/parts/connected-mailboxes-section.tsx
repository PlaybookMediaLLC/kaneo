import { Mail, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { problemOf } from "../../../core/problem-of";
import { useConnectImapMailbox } from "../../../hooks/team/use-connect-imap-mailbox";
import { useStartMailboxOAuth } from "../../../hooks/team/use-start-mailbox-oauth";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  SettingsCard,
  SettingsEmpty,
  SettingsSection,
  toast,
} from "../../../ui/upstream";
import { ImapMailboxForm, type ImapMailboxValues } from "./imap-mailbox-form";
import { MailboxRow, type MailboxItem } from "./mailbox-row";

export interface ConnectedMailboxesSectionProps {
  workspaceId: string;
  mailboxes: readonly MailboxItem[];
  personalOnly?: boolean;
}

function toImapJson(values: ImapMailboxValues) {
  const smtpPort = values.smtpPort ?? 465;
  return {
    accountKind: values.accountKind,
    emailAddress: values.emailAddress,
    displayName: values.displayName?.trim() || values.emailAddress,
    imapHost: values.imapHost,
    imapPort: values.imapPort,
    imapTls: true,
    ...(values.smtpHost ? { smtpHost: values.smtpHost } : {}),
    smtpPort,
    smtpTls: smtpPort === 465,
    username: values.username,
    password: values.password,
  };
}

/** Shared and personal connected mailboxes (Gmail, Microsoft 365, IMAP/SMTP). */
export function ConnectedMailboxesSection({
  workspaceId,
  mailboxes,
  personalOnly = false,
}: ConnectedMailboxesSectionProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const startOAuth = useStartMailboxOAuth(team.viewer);
  const connectImap = useConnectImapMailbox(team.viewer);
  const [imapOpen, setImapOpen] = useState(false);
  const [startingProvider, setStartingProvider] = useState<
    "gmail" | "microsoft365" | null
  >(null);
  const canCreateShared = !personalOnly && team.permissions.manageSettings;
  const canConnect = team.permissions.update || team.permissions.manageSettings;
  const defaultKind: "shared" | "private" = canCreateShared
    ? "shared"
    : "private";

  const launchOAuth = (provider: "gmail" | "microsoft365") => {
    setStartingProvider(provider);
    startOAuth.mutate(
      { param: { workspaceId }, json: { provider, accountKind: defaultKind } },
      {
        onSuccess: (res) => window.location.assign(res.authUrl),
        onError: () => toast.error(t("settings-conversations.email.failed")),
        onSettled: () => setStartingProvider(null),
      },
    );
  };

  return (
    <SettingsSection
      title={t(
        personalOnly
          ? "settings-conversations.email.mailboxes.personalTitle"
          : "settings-conversations.email.mailboxes.title",
      )}
      action={
        canConnect ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              disabled={startOAuth.isPending && startingProvider !== "gmail"}
              loading={startOAuth.isPending && startingProvider === "gmail"}
              onClick={() => launchOAuth("gmail")}
            >
              {t("settings-conversations.email.mailboxes.connectGmail")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={
                startOAuth.isPending && startingProvider !== "microsoft365"
              }
              loading={
                startOAuth.isPending && startingProvider === "microsoft365"
              }
              onClick={() => launchOAuth("microsoft365")}
            >
              {t("settings-conversations.email.mailboxes.connectM365")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImapOpen(true)}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {t("settings-conversations.email.mailboxes.connectImap")}
            </Button>
          </div>
        ) : null
      }
    >
      <SettingsCard>
        {mailboxes.length ? (
          mailboxes.map((mailbox) => (
            <MailboxRow
              key={mailbox.id}
              workspaceId={workspaceId}
              mailbox={mailbox}
            />
          ))
        ) : (
          <SettingsEmpty
            icon={<Mail />}
            title={t("settings-conversations.email.mailboxes.empty")}
            description={t("settings-conversations.email.mailboxes.emptyText")}
          />
        )}
      </SettingsCard>
      <Dialog open={imapOpen} onOpenChange={setImapOpen}>
        <DialogPopup>
          <DialogHeader>
            <DialogTitle>
              {t("settings-conversations.email.mailboxes.imapDialog")}
            </DialogTitle>
            <DialogDescription>
              {t("settings-conversations.email.mailboxes.imapDialogText")}
            </DialogDescription>
          </DialogHeader>
          <ImapMailboxForm
            canCreateShared={canCreateShared}
            onSubmit={async (values) => {
              const problem = await problemOf(
                connectImap.mutateAsync({
                  param: { workspaceId },
                  json: toImapJson(values),
                }),
              );
              if (!problem) setImapOpen(false);
              return problem;
            }}
          />
        </DialogPopup>
      </Dialog>
    </SettingsSection>
  );
}
