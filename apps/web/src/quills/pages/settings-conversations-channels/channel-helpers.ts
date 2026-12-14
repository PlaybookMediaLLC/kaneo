import { resolveApiBaseUrl } from "@kaneo/libs";
import type { StatusTone } from "../../ui/upstream";
import type {
  MessagingChannel,
  MessagingChannelItem,
  VoiceCallStatus,
  VoiceProvider,
  VoiceTranscriptMessage,
} from "./channel-types";

export const VOICE_PROVIDER_OPTIONS: readonly VoiceProvider[] = [
  "twilio",
  "sip",
  "webrtc",
];

export const VOICE_PROVIDER_LABEL_KEYS: Record<VoiceProvider, string> = {
  twilio: "channels-admin.voice.providers.twilio",
  sip: "channels-admin.voice.providers.sip",
  webrtc: "channels-admin.voice.providers.webrtc",
};

export const VOICE_STATUS_OPTIONS: readonly VoiceCallStatus[] = [
  "ringing",
  "in_progress",
  "completed",
  "handed_off",
  "failed",
  "no_answer",
];

export const VOICE_STATUS_LABEL_KEYS: Record<VoiceCallStatus, string> = {
  ringing: "channels-admin.voice.sessions.statuses.ringing",
  in_progress: "channels-admin.voice.sessions.statuses.in_progress",
  completed: "channels-admin.voice.sessions.statuses.completed",
  handed_off: "channels-admin.voice.sessions.statuses.handed_off",
  failed: "channels-admin.voice.sessions.statuses.failed",
  no_answer: "channels-admin.voice.sessions.statuses.no_answer",
};

export const VOICE_SENDER_LABEL_KEYS: Record<
  VoiceTranscriptMessage["senderType"],
  string
> = {
  visitor: "channels-admin.voice.sessions.drawer.senders.visitor",
  agent: "channels-admin.voice.sessions.drawer.senders.agent",
  system: "channels-admin.voice.sessions.drawer.senders.system",
};

export const MESSAGING_CHANNEL_NAME_KEYS: Record<MessagingChannel, string> = {
  whatsapp: "channels-admin.messaging.channels.whatsapp.name",
  instagram: "channels-admin.messaging.channels.instagram.name",
  facebook_messenger:
    "channels-admin.messaging.channels.facebook_messenger.name",
  discord: "channels-admin.messaging.channels.discord.name",
  sms: "channels-admin.messaging.channels.sms.name",
};

export const MESSAGING_CHANNEL_DESC_KEYS: Record<MessagingChannel, string> = {
  whatsapp: "channels-admin.messaging.channels.whatsapp.description",
  instagram: "channels-admin.messaging.channels.instagram.description",
  facebook_messenger:
    "channels-admin.messaging.channels.facebook_messenger.description",
  discord: "channels-admin.messaging.channels.discord.description",
  sms: "channels-admin.messaging.channels.sms.description",
};

export type NonSecretFieldKey =
  | "externalAccountId"
  | "phoneNumber"
  | "pageId"
  | "guildId";

export type SecretFieldKey =
  | "accessToken"
  | "appSecret"
  | "authToken"
  | "botToken"
  | "publicKey";

export interface ChannelFieldSpec<K extends string> {
  key: K;
  labelKey: string;
  placeholderKey: string;
}

export interface MessagingChannelSpec {
  nonSecretFields: readonly ChannelFieldSpec<NonSecretFieldKey>[];
  secretFields: readonly ChannelFieldSpec<SecretFieldKey>[];
}

export const MESSAGING_CHANNEL_SPECS: Record<
  MessagingChannel,
  MessagingChannelSpec
> = {
  whatsapp: {
    nonSecretFields: [
      {
        key: "externalAccountId",
        labelKey: "channels-admin.messaging.dialog.fields.whatsappAccountId",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.whatsappAccountIdPlaceholder",
      },
      {
        key: "phoneNumber",
        labelKey: "channels-admin.messaging.dialog.fields.phoneNumber",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.phoneNumberPlaceholder",
      },
    ],
    secretFields: [
      {
        key: "accessToken",
        labelKey: "channels-admin.messaging.dialog.fields.accessToken",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.accessTokenPlaceholder",
      },
      {
        key: "appSecret",
        labelKey: "channels-admin.messaging.dialog.fields.appSecret",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.appSecretPlaceholder",
      },
    ],
  },
  instagram: {
    nonSecretFields: [
      {
        key: "pageId",
        labelKey: "channels-admin.messaging.dialog.fields.instagramPageId",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.instagramPageIdPlaceholder",
      },
    ],
    secretFields: [
      {
        key: "accessToken",
        labelKey: "channels-admin.messaging.dialog.fields.accessToken",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.accessTokenPlaceholder",
      },
      {
        key: "appSecret",
        labelKey: "channels-admin.messaging.dialog.fields.appSecret",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.appSecretPlaceholder",
      },
    ],
  },
  facebook_messenger: {
    nonSecretFields: [
      {
        key: "pageId",
        labelKey: "channels-admin.messaging.dialog.fields.facebookPageId",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.facebookPageIdPlaceholder",
      },
    ],
    secretFields: [
      {
        key: "accessToken",
        labelKey: "channels-admin.messaging.dialog.fields.accessToken",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.accessTokenPlaceholder",
      },
      {
        key: "appSecret",
        labelKey: "channels-admin.messaging.dialog.fields.appSecret",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.appSecretPlaceholder",
      },
    ],
  },
  discord: {
    nonSecretFields: [
      {
        key: "externalAccountId",
        labelKey: "channels-admin.messaging.dialog.fields.discordApplicationId",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.discordApplicationIdPlaceholder",
      },
      {
        key: "guildId",
        labelKey: "channels-admin.messaging.dialog.fields.discordGuildId",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.discordGuildIdPlaceholder",
      },
    ],
    secretFields: [
      {
        key: "botToken",
        labelKey: "channels-admin.messaging.dialog.fields.botToken",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.botTokenPlaceholder",
      },
      {
        key: "publicKey",
        labelKey: "channels-admin.messaging.dialog.fields.publicKey",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.publicKeyPlaceholder",
      },
    ],
  },
  sms: {
    nonSecretFields: [
      {
        key: "externalAccountId",
        labelKey: "channels-admin.messaging.dialog.fields.twilioAccountSid",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.twilioAccountSidPlaceholder",
      },
      {
        key: "phoneNumber",
        labelKey: "channels-admin.messaging.dialog.fields.phoneNumber",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.phoneNumberPlaceholder",
      },
    ],
    secretFields: [
      {
        key: "authToken",
        labelKey: "channels-admin.messaging.dialog.fields.authToken",
        placeholderKey:
          "channels-admin.messaging.dialog.fields.authTokenPlaceholder",
      },
    ],
  },
};

export function resolveWebhookUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const apiBase = resolveApiBaseUrl(import.meta.env.VITE_API_URL);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (apiBase) return `${apiBase.replace(/\/$/, "")}${normalizedPath}`;
  if (typeof window !== "undefined") {
    return `${window.location.origin}${normalizedPath}`;
  }
  return normalizedPath;
}

export function maskIdentifier(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) return "••••";
  if (trimmed.length <= 8) return `•••${trimmed.slice(-4)}`;
  return `${trimmed.slice(0, 3)}••••${trimmed.slice(-4)}`;
}

export function primaryAccountIdentifier(
  item: MessagingChannelItem,
): string | null {
  return (
    item.phoneNumber ?? item.pageId ?? item.externalAccountId ?? item.guildId
  );
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

export function voiceStatusTone(status: VoiceCallStatus): StatusTone {
  if (status === "completed") return "success";
  if (status === "ringing" || status === "in_progress") return "warning";
  if (status === "failed") return "destructive";
  return "neutral";
}

export function isHandoffEligible(status: VoiceCallStatus): boolean {
  return status === "ringing" || status === "in_progress";
}

export function isValidDiscordPublicKey(value: string): boolean {
  return /^[\da-f]{64}$/i.test(value.trim());
}

export interface MessagingDialogValues {
  enabled: boolean;
  externalAccountId: string;
  phoneNumber: string;
  pageId: string;
  guildId: string;
  accessToken: string;
  appSecret: string;
  authToken: string;
  botToken: string;
  publicKey: string;
}

export function initialMessagingDialogValues(
  item: MessagingChannelItem,
): MessagingDialogValues {
  return {
    enabled: item.configured ? item.enabled : true,
    externalAccountId: item.externalAccountId ?? "",
    phoneNumber: item.phoneNumber ?? "",
    pageId: item.pageId ?? "",
    guildId: item.guildId ?? "",
    accessToken: "",
    appSecret: "",
    authToken: "",
    botToken: "",
    publicKey: "",
  };
}

export function buildMessagingUpsertPayload(
  item: MessagingChannelItem,
  values: MessagingDialogValues,
) {
  const spec = MESSAGING_CHANNEL_SPECS[item.channel];
  const payload: Record<string, string | boolean | null> = {
    enabled: values.enabled,
  };
  for (const field of spec.nonSecretFields) {
    payload[field.key] = values[field.key].trim() || null;
  }
  for (const field of spec.secretFields) {
    const trimmed = values[field.key].trim();
    if (trimmed) payload[field.key] = trimmed;
  }
  return payload;
}
