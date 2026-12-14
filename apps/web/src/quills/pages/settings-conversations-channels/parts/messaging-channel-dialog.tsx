import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { useUpsertMessagingChannel } from "../../../hooks/team/use-upsert-messaging-channel";
import { useTeamRuntime } from "../../../team/runtime";
import { PortalForm } from "../../../ui/portal-form";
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
  MESSAGING_CHANNEL_NAME_KEYS,
  MESSAGING_CHANNEL_SPECS,
  buildMessagingUpsertPayload,
  initialMessagingDialogValues,
  isValidDiscordPublicKey,
  type MessagingDialogValues,
} from "../channel-helpers";
import type {
  MessagingChannelItem,
  UpsertMessagingChannelRequest,
} from "../channel-types";
import { MessagingChannelDialogFields } from "./messaging-channel-dialog-fields";

const dialogSchema = z.object({
  enabled: z.boolean(),
  externalAccountId: z.string(),
  phoneNumber: z.string(),
  pageId: z.string(),
  guildId: z.string(),
  accessToken: z.string(),
  appSecret: z.string(),
  authToken: z.string(),
  botToken: z.string(),
  publicKey: z.string(),
});

export interface MessagingChannelDialogProps {
  workspaceId: string;
  item: MessagingChannelItem | null;
  onClose: () => void;
}

function useMessagingChannelSubmit(
  workspaceId: string,
  item: MessagingChannelItem | null,
  channelName: string,
  onClose: () => void,
) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const upsert = useUpsertMessagingChannel(team.viewer);

  return async (
    values: MessagingDialogValues,
  ): Promise<PortalProblem | void> => {
    if (!item) return;
    if (
      item.channel === "discord" &&
      values.publicKey.trim() &&
      !isValidDiscordPublicKey(values.publicKey)
    ) {
      return {
        kind: "invalid",
        issues: [
          {
            path: "publicKey",
            message: t(
              "channels-admin.messaging.dialog.fields.publicKeyInvalid",
            ),
          },
        ],
      };
    }
    try {
      await upsert.mutateAsync({
        param: { workspaceId, channel: item.channel },
        json: buildMessagingUpsertPayload(
          item,
          values,
        ) as UpsertMessagingChannelRequest["json"],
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
}

export function MessagingChannelDialog({
  workspaceId,
  item,
  onClose,
}: MessagingChannelDialogProps) {
  const { t } = useTranslation("quills");
  const channelName = item ? t(MESSAGING_CHANNEL_NAME_KEYS[item.channel]) : "";
  const handleSubmit = useMessagingChannelSubmit(
    workspaceId,
    item,
    channelName,
    onClose,
  );

  if (!item) return null;

  const spec = MESSAGING_CHANNEL_SPECS[item.channel];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPopup className="max-w-lg">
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
        <PortalForm
          key={item.channel}
          schema={dialogSchema}
          defaultValues={initialMessagingDialogValues(item)}
          submitKey="channels-admin.common.save"
          className="max-w-none gap-0 py-0"
          onSubmit={handleSubmit}
          footer={(form) => (
            <DialogFooter className="w-full justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={form.formState.isSubmitting}
                onClick={onClose}
              >
                {t("channels-admin.common.cancel")}
              </Button>
            </DialogFooter>
          )}
        >
          {(form) => {
            const values = form.watch();
            return (
              <DialogPanel className="space-y-4">
                <MessagingChannelDialogFields
                  spec={spec}
                  hasCredentials={item.hasCredentials}
                  enabled={values.enabled}
                  nonSecrets={values}
                  secrets={values}
                  disabled={form.formState.isSubmitting}
                  validationError={
                    form.formState.errors.publicKey?.message ?? null
                  }
                  onEnabledChange={(next) =>
                    form.setValue("enabled", next, { shouldDirty: true })
                  }
                  onNonSecretChange={(key, value) =>
                    form.setValue(key, value, { shouldDirty: true })
                  }
                  onSecretChange={(key, value) => {
                    form.clearErrors(key);
                    form.setValue(key, value, { shouldDirty: true });
                  }}
                />
              </DialogPanel>
            );
          }}
        </PortalForm>
      </DialogPopup>
    </Dialog>
  );
}
