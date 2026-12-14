import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  MessagingChannelItem,
  UpsertMessagingChannelRequest,
} from "../../../api/team/messaging-channels";
import type { PortalProblem } from "../../../core/types";
import { useUpsertMessagingChannel } from "../../../hooks/team/use-messaging-channels";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  toast,
} from "../../../ui/upstream";
import {
  MESSAGING_CHANNEL_SPECS,
  isValidDiscordPublicKey,
} from "../channel-helpers";
import {
  MessagingChannelDialogFields,
  type NonSecretState,
  type SecretState,
} from "./messaging-channel-dialog-fields";

const EMPTY_SECRETS: SecretState = {
  accessToken: "",
  appSecret: "",
  authToken: "",
  botToken: "",
  publicKey: "",
};

function initialNonSecrets(item: MessagingChannelItem | null): NonSecretState {
  return {
    externalAccountId: item?.externalAccountId ?? "",
    phoneNumber: item?.phoneNumber ?? "",
    pageId: item?.pageId ?? "",
    guildId: item?.guildId ?? "",
  };
}

function buildUpsertPayload(
  item: MessagingChannelItem,
  enabled: boolean,
  nonSecrets: NonSecretState,
  secrets: SecretState,
): UpsertMessagingChannelRequest["json"] {
  const spec = MESSAGING_CHANNEL_SPECS[item.channel];
  const payload: UpsertMessagingChannelRequest["json"] = { enabled };
  for (const field of spec.nonSecretFields) {
    payload[field.key] = nonSecrets[field.key].trim() || null;
  }
  for (const field of spec.secretFields) {
    const trimmed = secrets[field.key].trim();
    if (trimmed) payload[field.key] = trimmed;
  }
  return payload;
}

export interface MessagingChannelDialogProps {
  workspaceId: string;
  item: MessagingChannelItem | null;
  onClose: () => void;
}

export function MessagingChannelDialog({
  workspaceId,
  item,
  onClose,
}: MessagingChannelDialogProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const upsert = useUpsertMessagingChannel(team.viewer);

  const [enabled, setEnabled] = useState(true);
  const [nonSecrets, setNonSecrets] = useState<NonSecretState>(() =>
    initialNonSecrets(item),
  );
  const [secrets, setSecrets] = useState<SecretState>(EMPTY_SECRETS);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setEnabled(item ? (item.configured ? item.enabled : true) : true);
    setNonSecrets(initialNonSecrets(item));
    setSecrets(EMPTY_SECRETS);
    setValidationError(null);
  }, [item]);

  if (!item) return null;

  const spec = MESSAGING_CHANNEL_SPECS[item.channel];
  const channelName = t(
    `channels-admin.messaging.channels.${item.channel}.name`,
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (
      item.channel === "discord" &&
      secrets.publicKey.trim() &&
      !isValidDiscordPublicKey(secrets.publicKey)
    ) {
      setValidationError(
        t("channels-admin.messaging.dialog.fields.publicKeyInvalid"),
      );
      return;
    }
    setValidationError(null);
    try {
      await upsert.mutateAsync({
        param: { workspaceId, channel: item.channel },
        json: buildUpsertPayload(item, enabled, nonSecrets, secrets),
      });
      toast.success(
        t("channels-admin.messaging.saved", { channel: channelName }),
      );
      onClose();
    } catch (error) {
      const kind = (error as Partial<PortalProblem> | null)?.kind;
      toast.error(
        kind === "conflict"
          ? t("channels-admin.common.encryptionNotConfigured")
          : t("channels-admin.common.saveFailed"),
      );
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPopup className="max-w-lg">
        <form onSubmit={(e) => void handleSubmit(e)}>
          <DialogHeader>
            <DialogTitle>
              {t("channels-admin.messaging.dialog.title", {
                channel: channelName,
              })}
            </DialogTitle>
            <DialogDescription>
              {t("channels-admin.messaging.dialog.description")}
            </DialogDescription>
          </DialogHeader>
          <DialogPanel className="space-y-4">
            <MessagingChannelDialogFields
              spec={spec}
              hasCredentials={item.hasCredentials}
              enabled={enabled}
              nonSecrets={nonSecrets}
              secrets={secrets}
              disabled={upsert.isPending}
              validationError={validationError}
              onEnabledChange={setEnabled}
              onNonSecretChange={(key, value) =>
                setNonSecrets((prev) => ({ ...prev, [key]: value }))
              }
              onSecretChange={(key, value) =>
                setSecrets((prev) => ({ ...prev, [key]: value }))
              }
            />
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={upsert.isPending}
              onClick={onClose}
            >
              {t("channels-admin.common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={upsert.isPending}>
              {upsert.isPending
                ? t("channels-admin.common.saving")
                : t("channels-admin.common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
