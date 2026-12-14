import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDeleteMessagingChannel } from "../../../hooks/team/use-delete-messaging-channel";
import { useListMessagingChannels } from "../../../hooks/team/use-list-messaging-channels";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  ConfirmDialog,
  SettingsNote,
  SettingsSection,
  toast,
} from "../../../ui/upstream";
import { MESSAGING_CHANNEL_NAME_KEYS } from "../channel-helpers";
import type { MessagingChannelItem } from "../channel-types";
import { MessagingChannelCard } from "./messaging-channel-card";
import { MessagingChannelDialog } from "./messaging-channel-dialog";

export interface MessagingChannelsTabProps {
  workspaceId: string;
}

export function MessagingChannelsTab({
  workspaceId,
}: MessagingChannelsTabProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;

  const listQuery = useListMessagingChannels(
    { param: { workspaceId } },
    team.viewer,
  );
  const disconnect = useDeleteMessagingChannel(team.viewer);

  const [editing, setEditing] = useState<MessagingChannelItem | null>(null);
  const [confirming, setConfirming] = useState<MessagingChannelItem | null>(
    null,
  );

  const handleConfirmDisconnect = async () => {
    if (!confirming) return;
    const channelName = t(MESSAGING_CHANNEL_NAME_KEYS[confirming.channel]);
    try {
      await disconnect.mutateAsync({
        param: { workspaceId, channel: confirming.channel },
      });
      toast.success(
        t("channels-admin.messaging.disconnected", { channel: channelName }),
      );
      setConfirming(null);
    } catch {
      toast.error(t("channels-admin.messaging.disconnectFailed"));
    }
  };

  const confirmChannelName = confirming
    ? t(MESSAGING_CHANNEL_NAME_KEYS[confirming.channel])
    : "";

  return (
    <SettingsSection
      title={t("channels-admin.messaging.title")}
      description={t("channels-admin.messaging.description")}
    >
      {!canManage ? (
        <SettingsNote>{t("channels-admin.common.readOnlyHint")}</SettingsNote>
      ) : null}
      <TeamStateView
        loading={listQuery.isPending}
        problem={listQuery.error}
        onRetry={() => void listQuery.refetch()}
      >
        <div className="space-y-4">
          {(listQuery.data?.items ?? []).map((item) => (
            <MessagingChannelCard
              key={item.channel}
              item={item}
              canManage={canManage}
              onConfigure={setEditing}
              onDisconnect={setConfirming}
            />
          ))}
        </div>
      </TeamStateView>

      <MessagingChannelDialog
        workspaceId={workspaceId}
        item={editing}
        onClose={() => setEditing(null)}
      />

      <ConfirmDialog
        open={Boolean(confirming)}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
        title={t("channels-admin.messaging.disconnectTitle", {
          channel: confirmChannelName,
        })}
        description={t("channels-admin.messaging.disconnectDescription", {
          channel: confirmChannelName,
        })}
        confirmLabel={t("channels-admin.messaging.disconnect")}
        pendingLabel={t("channels-admin.messaging.disconnecting")}
        pending={disconnect.isPending}
        onConfirm={() => void handleConfirmDisconnect()}
      />
    </SettingsSection>
  );
}
