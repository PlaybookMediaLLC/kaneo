import { createHash } from "node:crypto";
import PostalMime from "postal-mime";
import {
  type ExtractedDataImage,
  extractDataUriImages,
  normalizeContentId,
  sanitizeInboundHtml,
} from "./html-media";
import { splitQuotedHtml, splitQuotedText } from "./quoted-reply";

export const MAX_RAW_EML_BYTES = 25 * 1024 * 1024;
const MAX_REFERENCES = 20;

export interface ParsedEmailAddress {
  address: string;
  name: string | null;
}

export interface ParsedEmailAttachment {
  filename: string;
  contentType: string;
  contentId: string | null;
  disposition: "inline" | "attachment";
  bytes: Uint8Array;
  sha256: string;
}

export interface ParsedEmailMessage {
  rfcMessageId: string | null;
  inReplyTo: string | null;
  references: string[];
  subject: string;
  from: ParsedEmailAddress | null;
  replyTo: ParsedEmailAddress | null;
  to: string[];
  cc: string[];
  bcc: string[];
  date: Date | null;
  bodyText: string;
  quotedText: string | null;
  htmlBody: string | null;
  quotedHtml: string | null;
  extractedDataImages: ExtractedDataImage[];
  attachments: ParsedEmailAttachment[];
  authHeaders: string[];
  arcAuthHeaders: string[];
  autoSubmitted: string | null;
  precedence: string | null;
  listUnsubscribe: string | null;
  listId: string | null;
  rawSha256: string;
  rawSize: number;
}

/** Canonical lowercase bare RFC 5322 Message-ID without angle brackets. */
export function normalizeMessageId(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const angle = /<([^<>\s]+)>/.exec(trimmed);
  const candidate = (angle ? angle[1] : trimmed) ?? "";
  const cleaned = candidate
    .replace(/^<+|>+$/g, "")
    .trim()
    .toLowerCase();
  return cleaned.length > 0 && cleaned.length <= 512 ? cleaned : null;
}

/** Parses RFC 5322 References preserving root + latest 19 ancestors (max 20). */
export function parseReferencesHeader(
  raw: string | null | undefined,
): string[] {
  if (!raw) return [];
  const matches = raw.match(/<[^<>\s]+>|[^\s,]+@[^\s,]+/g) ?? [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const token of matches) {
    const id = normalizeMessageId(token);
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  if (out.length <= MAX_REFERENCES) return out;
  return [out[0]!, ...out.slice(-(MAX_REFERENCES - 1))];
}

function collectAddresses(
  list: ReadonlyArray<{ address?: string; name?: string }> | undefined,
): string[] {
  if (!list?.length) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of list) {
    const addr = entry.address?.trim().toLowerCase();
    if (addr && !seen.has(addr)) {
      seen.add(addr);
      out.push(addr);
    }
  }
  return out;
}

function toBytes(content: ArrayBuffer | Uint8Array | string): Uint8Array {
  if (content instanceof Uint8Array) return content;
  if (typeof content === "string") return Buffer.from(content, "utf8");
  return new Uint8Array(content);
}

function htmlToPlainFallback(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function headerValues(
  headers: ReadonlyArray<{ key: string; value: string }>,
  name: string,
): string[] {
  const lower = name.toLowerCase();
  return headers
    .filter((h) => h.key.toLowerCase() === lower)
    .map((h) => h.value);
}

function parseAddressEntry(
  entry: { address?: string; name?: string } | undefined,
): ParsedEmailAddress | null {
  const address = entry?.address?.trim().toLowerCase();
  if (!address) return null;
  return { address, name: entry?.name?.trim() || null };
}

function parseAttachments(
  list:
    | ReadonlyArray<{
        filename?: string | null;
        mimeType?: string;
        contentId?: string;
        disposition?: string | null;
        content: ArrayBuffer | Uint8Array | string;
      }>
    | undefined,
): ParsedEmailAttachment[] {
  return (list ?? []).map((att) => {
    const bytes = toBytes(att.content);
    return {
      filename: att.filename?.trim() || "attachment",
      contentType: att.mimeType || "application/octet-stream",
      contentId: normalizeContentId(att.contentId),
      disposition: att.disposition === "inline" ? "inline" : "attachment",
      bytes,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
  });
}

function parseDateValue(raw: string | undefined): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseBodies(html: string | undefined, text: string | undefined) {
  const splitHtml = html ? splitQuotedHtml(html) : null;
  const extracted = splitHtml ? extractDataUriImages(splitHtml.bodyHtml) : null;
  const htmlBody = extracted ? sanitizeInboundHtml(extracted.text) : null;
  const quotedHtml = splitHtml?.quotedHtml
    ? sanitizeInboundHtml(splitHtml.quotedHtml)
    : null;
  const rawText = text ?? (htmlBody ? htmlToPlainFallback(htmlBody) : "");
  const { bodyText, quotedText } = splitQuotedText(rawText);
  return {
    bodyText,
    quotedText,
    htmlBody,
    quotedHtml,
    extractedDataImages: extracted?.images ?? [],
  };
}

/** Parses raw RFC 5322 `.eml` bytes using `postal-mime`, splitting quoted replies BEFORE HTML sanitization. */
export async function parseRawRfc822(
  rawBytes: Uint8Array,
): Promise<ParsedEmailMessage> {
  if (rawBytes.byteLength > MAX_RAW_EML_BYTES) {
    throw new Error("Raw email exceeds 25 MiB limit");
  }
  const parsed = await new PostalMime().parse(rawBytes);
  const headers = parsed.headers ?? [];
  const bodies = parseBodies(parsed.html, parsed.text);

  return {
    rfcMessageId: normalizeMessageId(parsed.messageId),
    inReplyTo: normalizeMessageId(parsed.inReplyTo),
    references: parseReferencesHeader(parsed.references),
    subject: parsed.subject?.trim() || "(No subject)",
    from: parseAddressEntry(parsed.from),
    replyTo: parseAddressEntry(parsed.replyTo?.[0]),
    to: collectAddresses(parsed.to),
    cc: collectAddresses(parsed.cc),
    bcc: collectAddresses(parsed.bcc),
    date: parseDateValue(parsed.date),
    ...bodies,
    attachments: parseAttachments(parsed.attachments),
    authHeaders: headerValues(headers, "authentication-results"),
    arcAuthHeaders: headerValues(headers, "arc-authentication-results"),
    autoSubmitted: headerValues(headers, "auto-submitted")[0] ?? null,
    precedence: headerValues(headers, "precedence")[0] ?? null,
    listUnsubscribe: headerValues(headers, "list-unsubscribe")[0] ?? null,
    listId: headerValues(headers, "list-id")[0] ?? null,
    rawSha256: createHash("sha256").update(rawBytes).digest("hex"),
    rawSize: rawBytes.byteLength,
  };
}
