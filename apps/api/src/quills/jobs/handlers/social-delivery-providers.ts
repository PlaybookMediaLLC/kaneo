import type { MessagingChannel } from "@quills/ai/channels";
import type { integrations } from "../../../database/quills/schema/integrations";

type IntegrationId = (typeof integrations.$inferSelect)["id"];

const SAFE_PATH_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

/** Strict per-provider host allowlists enforced by `providerJson` (ADR-009). */
export const SOCIAL_PROVIDER_HOST_ALLOWLIST: Record<MessagingChannel, RegExp> =
  {
    whatsapp: /^graph\.facebook\.com$/,
    instagram: /^graph\.facebook\.com$/,
    facebook_messenger: /^graph\.facebook\.com$/,
    sms: /^api\.twilio\.com$/,
    discord: /^discord\.com$/,
  };

export type SocialDeliveryTarget = {
  channel: MessagingChannel;
  integrationId: IntegrationId;
  threadKey: string;
  content: string;
  config: Record<string, unknown>;
  secrets: Record<string, string>;
};

export type SocialProviderRequest = {
  url: string;
  hostAllowlist: RegExp;
  init: { method: "POST"; headers: Record<string, string>; body: string };
};

function readString(obj: Record<string, unknown>, key: string): string {
  const val = obj[key];
  return typeof val === "string" ? val.trim() : "";
}

function buildWhatsappRequest(
  target: SocialDeliveryTarget,
): SocialProviderRequest | { error: string } {
  const phoneId =
    readString(target.config, "externalAccountId") ||
    readString(target.config, "pageId");
  const token = target.secrets.accessToken;
  if (!token || !SAFE_PATH_SEGMENT.test(phoneId)) {
    return { error: "WhatsApp access token or phone number ID is missing." };
  }
  return {
    url: `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`,
    hostAllowlist: SOCIAL_PROVIDER_HOST_ALLOWLIST.whatsapp,
    init: {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: target.threadKey,
        type: "text",
        text: { body: target.content },
      }),
    },
  };
}

function buildMetaDmRequest(
  target: SocialDeliveryTarget,
): SocialProviderRequest | { error: string } {
  const pageId = readString(target.config, "pageId") || "me";
  const token = target.secrets.accessToken;
  if (!token || !SAFE_PATH_SEGMENT.test(pageId)) {
    return { error: "Meta access token or page ID is missing." };
  }
  return {
    url: `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/messages`,
    hostAllowlist: SOCIAL_PROVIDER_HOST_ALLOWLIST[target.channel],
    init: {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        recipient: { id: target.threadKey },
        message: { text: target.content },
      }),
    },
  };
}

function buildSmsRequest(
  target: SocialDeliveryTarget,
): SocialProviderRequest | { error: string } {
  const accountSid = readString(target.config, "externalAccountId");
  const fromNumber = readString(target.config, "phoneNumber");
  const authToken = target.secrets.authToken;
  if (!authToken || !fromNumber || !SAFE_PATH_SEGMENT.test(accountSid)) {
    return {
      error: "Twilio Account SID, phone number, or auth token is missing.",
    };
  }
  const basic = Buffer.from(`${accountSid}:${authToken}`, "utf8").toString(
    "base64",
  );
  return {
    url: `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
    hostAllowlist: SOCIAL_PROVIDER_HOST_ALLOWLIST.sms,
    init: {
      method: "POST",
      headers: {
        authorization: `Basic ${basic}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: target.threadKey,
        From: fromNumber,
        Body: target.content,
      }).toString(),
    },
  };
}

function buildDiscordRequest(
  target: SocialDeliveryTarget,
): SocialProviderRequest | { error: string } {
  const botToken = target.secrets.botToken;
  if (!botToken || !SAFE_PATH_SEGMENT.test(target.threadKey)) {
    return { error: "Discord bot token or channel ID is missing." };
  }
  return {
    url: `https://discord.com/api/v10/channels/${encodeURIComponent(target.threadKey)}/messages`,
    hostAllowlist: SOCIAL_PROVIDER_HOST_ALLOWLIST.discord,
    init: {
      method: "POST",
      headers: {
        authorization: `Bot ${botToken}`,
        "content-type": "application/json",
        "user-agent": "Quills",
      },
      body: JSON.stringify({ content: target.content.slice(0, 2000) }),
    },
  };
}

/** Builds a strict HTTPS request targeting only the channel's allowlisted provider host. */
export function buildSocialProviderRequest(
  target: SocialDeliveryTarget,
): SocialProviderRequest | { error: string } {
  if (target.channel === "whatsapp") return buildWhatsappRequest(target);
  if (target.channel === "instagram" || target.channel === "facebook_messenger")
    return buildMetaDmRequest(target);
  return target.channel === "sms"
    ? buildSmsRequest(target)
    : buildDiscordRequest(target);
}

export function extractExternalId(
  channel: MessagingChannel,
  response: unknown,
): string | null {
  if (!response || typeof response !== "object") return null;
  const rec = response as Record<string, unknown>;
  if (channel === "whatsapp") {
    const first = Array.isArray(rec.messages) ? rec.messages[0] : undefined;
    const id = (first as { id?: unknown } | undefined)?.id;
    return typeof id === "string" ? id : null;
  }
  if (channel === "instagram" || channel === "facebook_messenger") {
    return typeof rec.message_id === "string" ? rec.message_id : null;
  }
  const key = channel === "sms" ? "sid" : "id";
  return typeof rec[key] === "string" ? (rec[key] as string) : null;
}
