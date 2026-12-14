import type { MetaProvider, NormalizedChannelMessage } from "./constants.js";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function unixToIso(raw: unknown, isMilliseconds: boolean): string {
  const num =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw)
        : Number.NaN;
  if (!Number.isFinite(num) || num <= 0) {
    return new Date(0).toISOString();
  }
  const ms = isMilliseconds ? num : num * 1000;
  const date = new Date(ms);
  return Number.isNaN(date.getTime())
    ? new Date(0).toISOString()
    : date.toISOString();
}

function extractWhatsappContacts(value: JsonRecord): Map<string, string> {
  const map = new Map<string, string>();
  for (const rawContact of asArray(value.contacts)) {
    const contact = asRecord(rawContact);
    const waId = asString(contact?.wa_id);
    const profile = asRecord(contact?.profile);
    const name = asString(profile?.name);
    if (waId && name) {
      map.set(waId, name);
    }
  }
  return map;
}

function extractWhatsappBody(msg: JsonRecord): string {
  const textBody = asString(asRecord(msg.text)?.body);
  if (textBody) return textBody;

  const buttonText = asString(asRecord(msg.button)?.text);
  if (buttonText) return buttonText;

  const interactive = asRecord(msg.interactive);
  const interactiveReply =
    asString(asRecord(interactive?.button_reply)?.title) ??
    asString(asRecord(interactive?.list_reply)?.title);
  if (interactiveReply) return interactiveReply;

  for (const mediaKey of ["image", "document", "video"] as const) {
    const caption = asString(asRecord(msg[mediaKey])?.caption);
    if (caption) return caption;
  }
  return "";
}

function extractWhatsappMediaUrls(msg: JsonRecord): string[] {
  const urls: string[] = [];
  for (const mediaKey of [
    "image",
    "document",
    "audio",
    "video",
    "sticker",
  ] as const) {
    const media = asRecord(msg[mediaKey]);
    const url = asString(media?.link) ?? asString(media?.url);
    if (url) urls.push(url);
  }
  return urls;
}

function normalizeWhatsappValue(value: JsonRecord): NormalizedChannelMessage[] {
  const contacts = extractWhatsappContacts(value);
  const results: NormalizedChannelMessage[] = [];

  for (const rawMsg of asArray(value.messages)) {
    const msg = asRecord(rawMsg);
    const id = asString(msg?.id);
    const from = asString(msg?.from);
    if (!msg || !id || !from) continue;

    results.push({
      provider: "whatsapp",
      externalMessageId: id,
      externalThreadId: from,
      senderExternalId: from,
      senderName: contacts.get(from) ?? null,
      body: extractWhatsappBody(msg),
      timestampIso: unixToIso(msg.timestamp, false),
      mediaUrls: extractWhatsappMediaUrls(msg),
    });
  }
  return results;
}

function extractMessagingMediaUrls(message: JsonRecord): string[] {
  const urls: string[] = [];
  for (const rawAttachment of asArray(message.attachments)) {
    const attachment = asRecord(rawAttachment);
    const url = asString(asRecord(attachment?.payload)?.url);
    if (url) urls.push(url);
  }
  return urls;
}

function normalizeMessagingEvent(
  provider: "instagram" | "facebook_messenger",
  rawEvent: unknown,
): NormalizedChannelMessage | null {
  const event = asRecord(rawEvent);
  const sender = asRecord(event?.sender);
  const message = asRecord(event?.message);
  if (!event || !sender || !message || message.is_echo === true) {
    return null;
  }

  const senderId = asString(sender.id);
  const messageId = asString(message.mid);
  if (!senderId || !messageId) return null;

  return {
    provider,
    externalMessageId: messageId,
    externalThreadId: senderId,
    senderExternalId: senderId,
    senderName: asString(sender.name),
    body: asString(message.text) ?? "",
    timestampIso: unixToIso(event.timestamp, true),
    mediaUrls: extractMessagingMediaUrls(message),
  };
}

/**
 * Extracts normalized inbound messages from Meta webhook payloads
 * (WhatsApp Cloud API, Instagram Messaging, Facebook Messenger).
 */
export function normalizeMetaWebhookPayload(
  provider: MetaProvider,
  payload: unknown,
): NormalizedChannelMessage[] {
  const root = asRecord(payload);
  if (!root) return [];

  const results: NormalizedChannelMessage[] = [];
  for (const rawEntry of asArray(root.entry)) {
    const entry = asRecord(rawEntry);
    if (!entry) continue;

    if (provider === "whatsapp") {
      for (const rawChange of asArray(entry.changes)) {
        const value = asRecord(asRecord(rawChange)?.value);
        if (value) {
          results.push(...normalizeWhatsappValue(value));
        }
      }
      continue;
    }

    for (const rawEvent of asArray(entry.messaging)) {
      const normalized = normalizeMessagingEvent(provider, rawEvent);
      if (normalized) {
        results.push(normalized);
      }
    }
  }
  return results;
}
