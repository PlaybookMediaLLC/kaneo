import {
  Camera,
  Hash,
  MessageCircle,
  MessageSquare,
  Smartphone,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  SettingsCard,
  SettingsRow,
  StatusBadge,
  type StatusTone,
} from "../../../ui/upstream";
import {
  MESSAGING_CHANNEL_DESC_KEYS,
  MESSAGING_CHANNEL_NAME_KEYS,
  maskIdentifier,
  primaryAccountIdentifier,
} from "../channel-helpers";
import type { MessagingChannel, MessagingChannelItem } from "../channel-types";
import { WebhookUrlField } from "./webhook-url-field";

function channelIcon(channel: MessagingChannel): ReactNode {
  switch (channel) {
    case "whatsapp":
      return <MessageCircle aria-hidden="true" />;
    case "instagram":
      return <Camera aria-hidden="true" />;
    case "facebook_messenger":
      return <MessageSquare aria-hidden="true" />;
    case "discord":
      return <Hash aria-hidden="true" />;
    case "sms":
      return <Smartphone aria-hidden="true" />;
  }
}

function channelStatus(item: MessagingChannelItem): {
  tone: StatusTone;
  labelKey: string;
} {
  if (item.enabled) {
    return {
      tone: "success",
      labelKey: "channels-admin.messaging.statusConnected",
    };
  }
  if (item.configured) {
    return {
      tone: "warning",
      labelKey: "channels-admin.messaging.statusDisabled",
    };
  }
  return {
    tone: "neutral",
    labelKey: "channels-admin.messaging.statusNotConfigured",
  };
}

export interface MessagingChannelCardProps {
  item: MessagingChannelItem;
  canManage: boolean;
  onConfigure: (item: MessagingChannelItem) => void;
  onDisconnect: (item: MessagingChannelItem) => void;
}

export function MessagingChannelCard({
  item,
  canManage,
  onConfigure,
  onDisconnect,
}: MessagingChannelCardProps) {
  const { t } = useTranslation("quills");
  const status = channelStatus(item);
  const maskedAccount = maskIdentifier(primaryAccountIdentifier(item));

  return (
    <SettingsCard>
      <SettingsRow
        stack
        icon={channelIcon(item.channel)}
        title={t(MESSAGING_CHANNEL_NAME_KEYS[item.channel])}
        description={t(MESSAGING_CHANNEL_DESC_KEYS[item.channel])}
        badge={
          <StatusBadge tone={status.tone}>{t(status.labelKey)}</StatusBadge>
        }
      >
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canManage}
          onClick={() => onConfigure(item)}
        >
          {t("channels-admin.messaging.configure")}
        </Button>
        {item.configured ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!canManage}
            onClick={() => onDisconnect(item)}
          >
            {t("channels-admin.messaging.disconnect")}
          </Button>
        ) : null}
      </SettingsRow>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span>{t("channels-admin.messaging.accountLabel")}</span>
            <span className="font-mono text-foreground">
              {maskedAccount ?? t("channels-admin.messaging.notSet")}
            </span>
          </span>
          <StatusBadge tone={item.hasCredentials ? "success" : "neutral"}>
            {item.hasCredentials
              ? t("channels-admin.common.credentialsConfigured")
              : t("channels-admin.common.credentialsMissing")}
          </StatusBadge>
        </div>
        <WebhookUrlField path={item.webhookUrl} />
      </div>
    </SettingsCard>
  );
}
