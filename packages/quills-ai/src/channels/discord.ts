import type { NormalizedDiscordInteraction } from "./constants.js";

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

function extractAuthor(root: JsonRecord): {
  authorId: string | null;
  authorName: string | null;
} {
  const member = asRecord(root.member);
  const user =
    asRecord(member?.user) ?? asRecord(root.user) ?? asRecord(root.author);
  const authorId = asString(user?.id);
  const authorName =
    asString(member?.nick) ??
    asString(user?.global_name) ??
    asString(user?.username);
  return { authorId, authorName };
}

function extractOptionValues(options: unknown[]): string[] {
  const parts: string[] = [];
  for (const rawOpt of options) {
    const opt = asRecord(rawOpt);
    if (!opt) continue;
    if (Array.isArray(opt.options)) {
      parts.push(...extractOptionValues(opt.options));
      continue;
    }
    if (
      typeof opt.value === "string" ||
      typeof opt.value === "number" ||
      typeof opt.value === "boolean"
    ) {
      parts.push(String(opt.value));
    }
  }
  return parts;
}

function extractCommandContent(data: JsonRecord): string {
  const optionParts = extractOptionValues(asArray(data.options));
  if (optionParts.length > 0) {
    return optionParts.join(" ").trim();
  }
  const commandName = asString(data.name);
  return commandName ? `/${commandName}` : "";
}

function extractModalContent(data: JsonRecord): string {
  const values: string[] = [];
  for (const rawRow of asArray(data.components)) {
    const row = asRecord(rawRow);
    for (const rawComp of asArray(row?.components)) {
      const val = asString(asRecord(rawComp)?.value);
      if (val) values.push(val);
    }
  }
  return values.join("\n").trim();
}

function extractTurnContent(root: JsonRecord, rawType: number | null): string {
  const direct = asString(root.content);
  if (direct) return direct;

  const data = asRecord(root.data);
  if (!data) return "";
  if (rawType === 2) return extractCommandContent(data);
  if (rawType === 5) return extractModalContent(data);
  return asString(data.custom_id) ?? "";
}

/**
 * Normalizes Discord HTTP interaction webhooks (PING vs slash command/modal/message turns).
 */
export function normalizeDiscordInteractionPayload(
  payload: unknown,
): NormalizedDiscordInteraction {
  const root = asRecord(payload);
  if (!root) {
    return { kind: "unsupported", rawType: null };
  }

  const rawType = typeof root.type === "number" ? root.type : null;
  if (rawType === 1) {
    return { kind: "ping" };
  }

  const externalMessageId = asString(root.id);
  const channelId =
    asString(root.channel_id) ?? asString(asRecord(root.channel)?.id);
  const { authorId, authorName } = extractAuthor(root);

  if (!externalMessageId || !channelId || !authorId) {
    return { kind: "unsupported", rawType };
  }

  const commandName = asString(asRecord(root.data)?.name);
  return {
    kind: "turn",
    externalMessageId,
    channelId,
    authorId,
    authorName,
    content: extractTurnContent(root, rawType),
    ...(commandName ? { commandName } : {}),
  };
}
