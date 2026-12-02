import { ShieldOff, Unplug } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListOffboardingMailboxesResponse } from "../../../api/team/list-offboarding-mailboxes";
import { useAdminDisconnectMailbox } from "../../../hooks/team/use-admin-disconnect-mailbox";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsEmpty,
  SettingsRow,
  SettingsSection,
  StatusBadge,
  toast,
} from "../../../ui/upstream";

type OffboardingMailbox = ListOffboardingMailboxesResponse["items"][number];

export interface OffboardingMailboxesSectionProps {
  workspaceId: string;
  items: readonly OffboardingMailbox[];
}

/** Admin-only offboarding metadata for private mailboxes of departed workspace members. */
export function OffboardingMailboxesSection({
  workspaceId,
  items,
}: OffboardingMailboxesSectionProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const disconnect = useAdminDisconnectMailbox(team.viewer);
  const [target, setTarget] = useState<OffboardingMailbox | null>(null);
  if (!team.permissions.manageSettings) return null;

  return (
    <SettingsSection
      title={t("settings-conversations.email.mailboxes.offboardingTitle")}
    >
      <SettingsCard>
        {items.length ? (
          items.map((item) => (
            <SettingsRow
              key={item.id}
              title={item.emailAddress}
              description={item.ownerDisplayName ?? item.provider}
              badge={<StatusBadge tone="neutral">{item.status}</StatusBadge>}
            >
              {item.status !== "disconnected" ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTarget(item)}
                >
                  <Unplug className="size-3.5" aria-hidden="true" />
                  {t("settings-conversations.email.mailboxes.adminDisconnect")}
                </Button>
              ) : null}
            </SettingsRow>
          ))
        ) : (
          <SettingsEmpty
            icon={<ShieldOff />}
            title={t("settings-conversations.email.mailboxes.offboardingEmpty")}
            description={t(
              "settings-conversations.email.mailboxes.offboardingEmptyText",
            )}
          />
        )}
      </SettingsCard>
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={t("settings-conversations.email.mailboxes.adminDisconnectTitle")}
        description={t(
          "settings-conversations.email.mailboxes.adminDisconnectText",
          { email: target?.emailAddress ?? "" },
        )}
        confirmLabel={t(
          "settings-conversations.email.mailboxes.adminDisconnect",
        )}
        pending={disconnect.isPending}
        onConfirm={() => {
          if (!target) return;
          disconnect.mutate(
            { param: { workspaceId, mailboxId: target.id } },
            {
              onSuccess: () => {
                setTarget(null);
                toast.success(
                  t("settings-conversations.email.mailboxes.disconnected"),
                );
              },
              onError: () =>
                toast.error(t("settings-conversations.email.failed")),
            },
          );
        }}
      />
    </SettingsSection>
  );
}
