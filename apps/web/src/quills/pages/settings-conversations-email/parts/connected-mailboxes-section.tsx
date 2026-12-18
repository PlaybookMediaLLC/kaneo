import { Mail } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { problemOf } from "../../../core/problem-of";
import type { PortalProblem } from "../../../core/types";
import { useConnectImapMailbox } from "../../../hooks/team/use-connect-imap-mailbox";
import { useStartMailboxOAuth } from "../../../hooks/team/use-start-mailbox-oauth";
import { useTeamRuntime } from "../../../team/runtime";
import {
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
import { M365ConnectDialog } from "./m365-connect-dialog";
import { MailboxConnectActions } from "./mailbox-connect-actions";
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
  const [m365Open, setM365Open] = useState(false);
  const [startingProvider, setStartingProvider] = useState<
    "gmail" | "microsoft365" | null
  >(null);
  const canCreateShared = !personalOnly && team.permissions.manageSettings;
  const canConnect = team.permissions.update || team.permissions.manageSettings;
  const [oauthKind, setOauthKind] = useState<"shared" | "private">(
    canCreateShared ? "shared" : "private",
  );
  const effectiveKind = canCreateShared ? oauthKind : "private";

  const launchOAuth = (
    provider: "gmail" | "microsoft365",
    extra?: { tenantId?: string; mailboxPath?: string },
  ) => {
    setStartingProvider(provider);
    const tenantId = extra?.tenantId?.trim() || undefined;
    const mailboxPath = extra?.mailboxPath?.trim() || undefined;
    startOAuth.mutate(
      {
        param: { workspaceId },
        json: {
          provider,
          accountKind: effectiveKind,
          ...(tenantId ? { tenantId } : {}),
          ...(mailboxPath ? { mailboxPath } : {}),
        },
      },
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
          <MailboxConnectActions
            canCreateShared={canCreateShared}
            effectiveKind={effectiveKind}
            onKindChange={setOauthKind}
            oauthPending={startOAuth.isPending}
            startingProvider={startingProvider}
            onGmail={() => launchOAuth("gmail")}
            onM365={() =>
              effectiveKind === "shared"
                ? setM365Open(true)
                : launchOAuth("microsoft365")
            }
            onImap={() => setImapOpen(true)}
          />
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
      <M365ConnectDialog
        open={m365Open}
        onOpenChange={setM365Open}
        loading={startOAuth.isPending && startingProvider === "microsoft365"}
        onConnect={(opts) => launchOAuth("microsoft365", opts)}
      />
      <ImapConnectDialog
        open={imapOpen}
        onOpenChange={setImapOpen}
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
    </SettingsSection>
  );
}

function ImapConnectDialog({
  open,
  onOpenChange,
  canCreateShared,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canCreateShared: boolean;
  onSubmit: (values: ImapMailboxValues) => Promise<PortalProblem | void>;
}) {
  const { t } = useTranslation("quills");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
          onSubmit={onSubmit}
        />
      </DialogPopup>
    </Dialog>
  );
}
