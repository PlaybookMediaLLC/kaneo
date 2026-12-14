// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  VOICE_CALL_STATUSES,
  VOICE_DIRECTIONS,
  VOICE_PROVIDERS,
  type VoiceCallStatus,
  type VoiceProvider,
} from "../../database/quills/schema/voice";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import { credentialText } from "../framework/integration-config";
import { addressHash } from "../framework/ip-block";
import { safeEqual } from "../framework/signed";

export const DEFAULT_VOICE_GREETING =
  "Hello, thanks for calling support. How can I help you today?";

const WEBRTC_TOKEN_PREFIX = "wrt1";
const WEBRTC_TOKEN_DOMAIN = "webrtc-token:v1:";
const DEFAULT_WEBRTC_TTL_SECS = 15 * 60;
const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "have",
  "your",
  "about",
  "what",
  "when",
  "where",
  "how",
  "can",
  "you",
  "are",
  "was",
  "were",
  "please",
  "help",
  "need",
]);

export type StoredVoiceConfig = {
  provider?: VoiceProvider;
  enabled?: boolean;
  phoneNumber?: string | null;
  sipDomain?: string | null;
  greetingText?: string;
  handoffNumber?: string | null;
  accountSid?: string | null;
};

export type VoiceWebrtcTokenClaims = {
  workspaceId: string;
  principalId: string;
  roomName: string;
  exp: number;
};

/** Mints a short-lived HMAC-signed WebRTC room token via canonical `resolveRuntimeSecret()`. */
export function mintVoiceWebrtcToken(input: {
  workspaceId: string;
  principalId: string;
  roomName: string;
  ttlSeconds?: number;
  now?: number;
}): { token: string; expiresAt: Date } {
  const now = input.now ?? Date.now();
  const ttl = Math.max(
    60,
    Math.min(3600, input.ttlSeconds ?? DEFAULT_WEBRTC_TTL_SECS),
  );
  const exp = now + ttl * 1000;
  const payload = Buffer.from(
    JSON.stringify({
      w: input.workspaceId,
      p: input.principalId,
      r: input.roomName,
      e: exp,
    }),
    "utf8",
  ).toString("base64url");
  const sig = addressHash(`${WEBRTC_TOKEN_DOMAIN}${payload}`);
  return {
    token: `${WEBRTC_TOKEN_PREFIX}.${payload}.${sig}`,
    expiresAt: new Date(exp),
  };
}

/** Verifies an ephemeral WebRTC room token in constant time against workspace and expiry. */
export function verifyVoiceWebrtcToken(
  token: string,
  expectedWorkspaceId: string,
  now = Date.now(),
): VoiceWebrtcTokenClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== WEBRTC_TOKEN_PREFIX) return null;
  const [payload, sig] = [parts[1]!, parts[2]!];
  if (!safeEqual(sig, addressHash(`${WEBRTC_TOKEN_DOMAIN}${payload}`)))
    return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as {
      w?: unknown;
      p?: unknown;
      r?: unknown;
      e?: unknown;
    };
    const valid =
      parsed.w === expectedWorkspaceId &&
      typeof parsed.p === "string" &&
      typeof parsed.r === "string" &&
      typeof parsed.e === "number" &&
      now <= parsed.e;
    if (!valid) return null;
    return {
      workspaceId: parsed.w as string,
      principalId: parsed.p as string,
      roomName: parsed.r as string,
      exp: parsed.e as number,
    };
  } catch {
    return null;
  }
}

export function extractVoiceKeywords(text: string): string[] {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
  return [...new Set(tokens)].slice(0, 6);
}

export function lexicalVoiceScore(
  keywords: readonly string[],
  haystack: string,
): number {
  if (keywords.length === 0) return 0;
  const lower = haystack.toLowerCase();
  const hits = keywords.filter((word) => lower.includes(word)).length;
  return Math.round((hits / keywords.length) * 100) / 100;
}

export function trimForSpeech(text: string, maxLen = 320): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "));
  return lastSentence >= 80
    ? cut.slice(0, lastSentence + 1).trim()
    : `${cut.trimEnd()}…`;
}

export function mapTwilioCallStatus(raw: string): VoiceCallStatus {
  const status = raw.toLowerCase();
  if (status === "queued" || status === "ringing") return "ringing";
  if (status === "completed") return "completed";
  if (status === "busy" || status === "no-answer" || status === "canceled")
    return "no_answer";
  return status === "failed" ? "failed" : "in_progress";
}

export function isTerminalVoiceStatus(status: VoiceCallStatus): boolean {
  return (
    status === "completed" || status === "failed" || status === "no_answer"
  );
}

export function buildNextVoiceConfig(
  prev: StoredVoiceConfig,
  body: z.output<typeof voiceConfigUpdateBodySchema>,
): StoredVoiceConfig {
  const pick = <T>(val: T | undefined, fallback: T | null | undefined) =>
    val !== undefined ? val : (fallback ?? null);
  return {
    provider: body.provider,
    enabled: body.enabled,
    phoneNumber: pick(body.phoneNumber, prev.phoneNumber),
    sipDomain: pick(body.sipDomain, prev.sipDomain),
    greetingText:
      body.greetingText ?? prev.greetingText ?? DEFAULT_VOICE_GREETING,
    handoffNumber: pick(body.handoffNumber, prev.handoffNumber),
    accountSid: pick(body.accountSid, prev.accountSid),
  };
}

const orNull = <T>(val: T | null | undefined): T | null =>
  val === undefined ? null : val;

export function formatVoiceConfigView(
  row:
    | {
        id: string;
        status: string;
        config: Record<string, unknown>;
        updatedAt: Date;
      }
    | undefined,
  account: { id: string } | undefined,
  creds: Record<string, string> | undefined,
) {
  const cfg = (row ? row.config : {}) as StoredVoiceConfig;
  return {
    accountId: orNull(account?.id),
    provider: cfg.provider ?? ("twilio" as const),
    enabled: Boolean(cfg.enabled && row?.status === "active" && account),
    phoneNumber: orNull(cfg.phoneNumber),
    sipDomain: orNull(cfg.sipDomain),
    greetingText: cfg.greetingText?.trim() || DEFAULT_VOICE_GREETING,
    handoffNumber: orNull(cfg.handoffNumber),
    webhookUrl: row
      ? `/quills-public/signed/channels/voice/${row.id}/twilio`
      : null,
    hasCredentials: Object.keys(creds ?? {}).length > 0,
    updatedAt: orNull(row?.updatedAt),
  };
}

export const voiceConfigResponseSchema = z
  .object({
    accountId: z.string().nullable(),
    provider: z.enum(VOICE_PROVIDERS),
    enabled: z.boolean(),
    phoneNumber: z.string().nullable(),
    sipDomain: z.string().nullable(),
    greetingText: z.string(),
    handoffNumber: z.string().nullable(),
    webhookUrl: z.string().nullable(),
    hasCredentials: z.boolean(),
    updatedAt: nullableResponseTimestamp,
  })
  .openapi({ description: "Workspace voice channel configuration." });

export const voiceConfigUpdateBodySchema = z.object({
  provider: z.enum(VOICE_PROVIDERS),
  enabled: z.boolean(),
  phoneNumber: z.string().trim().max(40).nullable().optional(),
  sipDomain: z.string().trim().max(200).nullable().optional(),
  greetingText: z.string().trim().min(1).max(500).optional(),
  handoffNumber: z.string().trim().max(40).nullable().optional(),
  accountSid: z.string().trim().min(1).max(120).optional(),
  authToken: z.string().trim().min(1).max(500).regex(credentialText).optional(),
  apiKey: z.string().trim().min(1).max(500).regex(credentialText).optional(),
});

export const voiceSessionParamsSchema = z.object({
  sessionId: flexibleToTypeIdSchema("vc_call"),
});

export const voiceSessionListQuerySchema = z.object({
  status: z.enum(VOICE_CALL_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const voiceSessionItemSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  channelAccountId: z.string().nullable(),
  provider: z.enum(VOICE_PROVIDERS),
  externalCallId: z.string(),
  direction: z.enum(VOICE_DIRECTIONS),
  fromNumber: z.string(),
  toNumber: z.string(),
  status: z.enum(VOICE_CALL_STATUSES),
  durationSecs: z.number().int(),
  recordingUrl: z.string().nullable(),
  handoffReason: z.string().nullable(),
  startedAt: responseTimestamp,
  endedAt: nullableResponseTimestamp,
  createdAt: responseTimestamp,
  updatedAt: responseTimestamp,
});

export const voiceSessionListResponseSchema = z.object({
  items: z.array(voiceSessionItemSchema),
});

export const voiceTranscriptMessageSchema = z.object({
  id: z.string(),
  senderType: z.enum(["visitor", "agent", "system"]),
  content: z.string(),
  isInternal: z.boolean(),
  createdAt: responseTimestamp,
});

export const voiceSessionDetailSchema = voiceSessionItemSchema.extend({
  messages: z.array(voiceTranscriptMessageSchema),
});

export const voiceHandoffBodySchema = z.object({
  reason: z.string().trim().min(1).max(500).optional(),
});

export const voiceWebrtcTokenBodySchema = z.object({
  roomLabel: z.string().trim().min(1).max(80).optional(),
});

export const voiceWebrtcTokenResponseSchema = z.object({
  roomName: z.string(),
  token: z.string(),
  expiresAt: responseTimestamp,
  iceServers: z.array(z.object({ urls: z.array(z.string()) })),
});

export const twilioVoiceParamsSchema = z.object({
  integrationId: z.string().min(1).max(80),
});

export const twilioVoiceWebhookBodySchema = z.object({
  CallSid: z.string().trim().min(1).max(120),
  From: z.string().max(120).optional(),
  To: z.string().max(120).optional(),
  CallStatus: z.string().max(60).optional(),
  SpeechResult: z.string().max(4000).optional(),
  Confidence: z.string().max(40).optional(),
  Digits: z.string().max(40).optional(),
  RecordingUrl: z.string().max(1000).optional(),
  CallDuration: z.string().max(40).optional(),
  Duration: z.string().max(40).optional(),
  Direction: z.string().max(40).optional(),
  SequenceNumber: z.string().max(40).optional(),
});
