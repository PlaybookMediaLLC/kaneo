import { resolveApiBaseUrl } from "@kaneo/libs";
import type {
  MessagingChannel,
  MessagingChannelItem,
} from "../../api/team/messaging-channels";
import type {
  VoiceCallStatus,
  VoiceProvider,
} from "../../api/team/voice-channel";
import type { StatusTone } from "../../ui/upstream";

export const VOICE_PROVIDER_OPTIONS: readonly VoiceProvider[] = [
  "twilio",
  "sip",
  "webrtc",
];

export const VOICE_STATUS_OPTIONS: readonly VoiceCallStatus[] = [
  "ringing",
  "in_progress",
  "completed",
  "handed_off",
  "failed",
  "no_answer",
];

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
