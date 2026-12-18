import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  createPublicKey,
  randomBytes,
  timingSafeEqual,
  verify as cryptoVerify,
} from "node:crypto";
import { resendApiKey } from "@kaneo/email/quills/provider";
import { isTypeId, toUuid } from "@kaneo/ids";
import { APIError } from "better-auth/api";
import { and, eq, inArray } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z as zodSchema } from "zod";
import type { Database, SignedScope } from "../../database/quills/client";
import {
  integrationPlatformCredentials,
  integrations,
} from "../../database/quills/schema/integrations";
import { kvStore } from "../../database/quills/schema/kv";
import { destinationFetch } from "../../import/destination-fetch";
import { assertPublicDestination } from "../../utils/assert-public-destination";
import { resolveFileSecret } from "../../utils/file-secret";
import {
  openCredentials,
  ProviderCallError,
  providerJson,
} from "./integration-config";
import {
  findWorkspaceTeammateByEmail,
  memberHoldsQuillsAction,
} from "./platform-reads";
import {
  inboundEmailFileKey,
  isQuillsStorageConfigured,
  putObject,
  registerInboundStorageObject,
} from "./files";
export { findWorkspaceTeammateByEmail };

// The signed audience: machine callers that prove themselves with a signature or a shared secret,
// never with a session. A verifier has two steps:
// 1. `locate`, before any database access: reads the raw body and headers, checks an instance
//    credential and the timestamp window where the provider signs one, and names where the
//    credential lives (SignedScope) and the delivery ID.
// 2. `verify`, inside the scoped transaction of that workspace (withQuillsSigned): reads the stored
//    secret and checks the signature in constant time. Verifiers whose locate already checked an
//    instance credential omit it.
// The workspace always comes from the credential: an integration row (quills.integration_workspace)
// or a workspace that an instance credential named. A failed check is 401 and changes nothing.

/** What a verifier reads. `raw` is the body exactly as received: signatures cover these bytes. */
export type SignedRequest = {
  url: string;
  raw: string;
  headers: Headers;
  params: Record<string, string>;
  query: Record<string, string>;
};
export type Located = {
  scope: SignedScope;
  /** Deduplicates deliveries. Must be covered by the signature, or be a digest of signed bytes. */
  deliveryId: string;
  /** Verified values from locate, for example the OAuth state's user. */
  claims?: Record<string, string>;
};
export type SignedVerifier<C = unknown> = {
  name: string;
  /** True when the instance credential is not configured: the route answers 404. */
  disabled?: () => boolean;
  locate: (request: SignedRequest) => Located | Promise<Located>;
  verify?: (
    db: Database,
    request: SignedRequest,
    located: Located,
  ) => Promise<C>;
};

export const unauthorized = () =>
  new HTTPException(401, { message: "Invalid signature" });
const sha256 = (value: string | Buffer) =>
  createHash("sha256").update(value).digest();
export const digest = (value: string) => sha256(value).toString("hex");

/** Constant-time comparison. Both sides are hashed first, so the length does not leak either. */
export function safeEqual(given: string, expected: string) {
  return (
    given.length > 0 &&
    expected.length > 0 &&
    timingSafeEqual(sha256(given), sha256(expected))
  );
}

/** Receipts keep a replayed delivery a no-op for 30 days. Retention removes expired rows. */
const RECEIPT_DAYS = 30;
const receiptKey = (verifier: string, deliveryId: string) =>
  `signed:${verifier}:${digest(deliveryId)}`;

/** True when this delivery was already processed in the scoped workspace. */
export async function deliverySeen(
  db: Database,
  verifier: string,
  deliveryId: string,
) {
  const [row] = await db
    .select({ key: kvStore.key })
    .from(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, receiptKey(verifier, deliveryId)),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * Records the delivery in the caller's transaction. False when it already exists: the request is a
 * replay. A concurrent duplicate waits on the key until the first commits, then sees the conflict.
 */
export async function recordDelivery(
  db: Database,
  verifier: string,
  deliveryId: string,
) {
  const rows = await db
    .insert(kvStore)
    .values({
      workspaceKey: "_",
      key: receiptKey(verifier, deliveryId),
      value: {},
      expiresAt: new Date(Date.now() + RECEIPT_DAYS * 86_400_000),
    })
    .onConflictDoNothing()
    .returning({ key: kvStore.key });
  return rows.length > 0;
}

/** The oldest signed event time that a handler may still apply: older ones may be replays past the receipt window. */
export const replayHorizon = () =>
  new Date(Date.now() - RECEIPT_DAYS * 86_400_000);

export type IntegrationCredential = {
  integrationId: (typeof integrations.$inferSelect)["id"];
  type: string;
  config: Record<string, unknown>;
};

/**
 * Status-sync webhooks of a connected integration (GitHub, GitLab). The path names the integration;
 * its sealed `webhookSecret` checks the request: GitHub's HMAC-SHA256 of the body
 * (`X-Hub-Signature-256`), GitLab's shared token (`X-Gitlab-Token`). Neither provider signs a
 * timestamp or its delivery header, so the delivery identity is the digest of the signed body: a
 * redelivery sends the same bytes. Handlers ignore events older than `replayHorizon()`.
 */
export const integrationWebhook: SignedVerifier<IntegrationCredential> = {
  name: "integration-webhook",
  locate: ({ raw, params }) => {
    const id = params.integrationId ?? "";
    if (!isTypeId(id, "integration")) throw unauthorized();
    return {
      scope: { integration: toUuid(id) },
      deliveryId: `${params.type}:${digest(raw)}`,
    };
  },
  verify: async (db, { raw, headers, params }) => {
    const id = params.integrationId ?? "";
    if (!isTypeId(id, "integration")) throw unauthorized();
    const [row] = await db
      .select({
        id: integrations.id,
        type: integrations.integrationType,
        config: integrations.config,
        secrets: integrations.secrets,
      })
      .from(integrations)
      .where(
        and(
          eq(integrations.id, id),
          eq(integrations.integrationType, params.type ?? ""),
          eq(integrations.status, "active"),
        ),
      );
    // Status sync must be on: a disabled sync answers 401 even if a stale secret survived.
    const enabled = Boolean(
      (row?.config as { statusSync?: unknown } | undefined)?.statusSync,
    );
    const secret =
      row && enabled && openCredentials(row.secrets)?.webhookSecret;
    if (typeof secret !== "string" || !secret) throw unauthorized();
    const valid =
      row.type === "github"
        ? safeEqual(
            headers.get("x-hub-signature-256") ?? "",
            `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`,
          )
        : row.type === "gitlab"
          ? safeEqual(headers.get("x-gitlab-token") ?? "", secret)
          : false;
    if (!valid) throw unauthorized();
    return {
      integrationId: row.id,
      type: row.type,
      config: row.config as Record<string, unknown>,
    };
  },
};

/** The active connection of `type` that the path names, with its secrets opened, or 401. */
async function pathIntegration(
  db: Database,
  params: Record<string, string>,
  type: string,
) {
  const id = params.integrationId ?? "";
  if (!isTypeId(id, "integration")) throw unauthorized();
  const [row] = await db
    .select({
      id: integrations.id,
      type: integrations.integrationType,
      config: integrations.config,
      secrets: integrations.secrets,
    })
    .from(integrations)
    .where(
      and(
        eq(integrations.id, id),
        eq(integrations.integrationType, type),
        eq(integrations.status, "active"),
      ),
    );
  if (!row) throw unauthorized();
  return {
    credential: {
      integrationId: row.id,
      type: row.type,
      config: row.config as Record<string, unknown>,
    } satisfies IntegrationCredential,
    secrets: openCredentials(row.secrets),
  };
}
const locateIntegration = (
  params: Record<string, string>,
  deliveryId: string,
) => {
  const id = params.integrationId ?? "";
  if (!isTypeId(id, "integration")) throw unauthorized();
  return { scope: { integration: toUuid(id) }, deliveryId };
};

const SLACK_TOLERANCE_SECONDS = 5 * 60;
/**
 * Slack app events of a connected Slack integration (the assistant's hook). The path names the
 * integration; the signing secret of the workspace's Slack app (its platform credentials) checks
 * `x-slack-signature`: `v0=` and the hex HMAC-SHA256 of `v0:<x-slack-request-timestamp>:<body>`,
 * with a five-minute window. Slack's `event_id` in the signed body is the delivery ID, so a Slack
 * retry is a replay; a body without one uses its digest.
 */
export const slackHook: SignedVerifier<IntegrationCredential> = {
  name: "slack-hook",
  locate: ({ raw, headers, params }) => {
    const seconds = Number(headers.get("x-slack-request-timestamp"));
    if (
      !Number.isInteger(seconds) ||
      Math.abs(Math.floor(Date.now() / 1000) - seconds) >
        SLACK_TOLERANCE_SECONDS
    )
      throw unauthorized();
    let eventId: unknown;
    try {
      eventId = (JSON.parse(raw) as { event_id?: unknown } | null)?.event_id;
    } catch {
      // The body schema answers 400 after the signature check.
    }
    return locateIntegration(
      params,
      typeof eventId === "string" && /^[A-Za-z0-9]{1,100}$/.test(eventId)
        ? `event:${eventId}`
        : digest(raw),
    );
  },
  verify: async (db, { raw, headers, params }) => {
    const { credential } = await pathIntegration(db, params, "slack");
    const [app] = await db
      .select({ secrets: integrationPlatformCredentials.secrets })
      .from(integrationPlatformCredentials)
      .where(eq(integrationPlatformCredentials.integrationType, "slack"));
    const secret = app && openCredentials(app.secrets)?.signingSecret;
    const timestamp = headers.get("x-slack-request-timestamp") ?? "";
    if (
      !secret ||
      !safeEqual(
        headers.get("x-slack-signature") ?? "",
        `v0=${createHmac("sha256", secret).update(`v0:${timestamp}:${raw}`).digest("hex")}`,
      )
    )
      throw unauthorized();
    return credential;
  },
};

/**
 * Segment identify calls of a connected Segment integration. The path names the integration; its
 * sealed shared secret checks `x-signature`: the base64 HMAC-SHA1 of the body. Segment signs no
 * timestamp, so the delivery ID is the digest of the signed body. Handlers ignore calls older than
 * `replayHorizon()`.
 */
export const segmentIdentify: SignedVerifier<IntegrationCredential> = {
  name: "segment-identify",
  locate: ({ raw, params }) => locateIntegration(params, digest(raw)),
  verify: async (db, { raw, headers, params }) => {
    const { credential, secrets } = await pathIntegration(
      db,
      params,
      "segment",
    );
    const secret = secrets?.incomingSecret;
    if (
      !secret ||
      !safeEqual(
        headers.get("x-signature") ?? "",
        createHmac("sha1", secret).update(raw).digest("base64"),
      )
    )
      throw unauthorized();
    return credential;
  },
};

/** The active connection matching one of `types` that the path names, with its secrets opened, or 401. */
async function pathIntegrationIn(
  db: Database,
  params: Record<string, string>,
  types: readonly string[],
) {
  const id = params.integrationId ?? "";
  if (!isTypeId(id, "integration")) throw unauthorized();
  const [row] = await db
    .select({
      id: integrations.id,
      type: integrations.integrationType,
      config: integrations.config,
      secrets: integrations.secrets,
    })
    .from(integrations)
    .where(
      and(
        eq(integrations.id, id),
        inArray(integrations.integrationType, [...types]),
        eq(integrations.status, "active"),
      ),
    );
  if (!row) throw unauthorized();
  return {
    credential: {
      integrationId: row.id,
      type: row.type,
      config: row.config as Record<string, unknown>,
    } satisfies IntegrationCredential,
    secrets: openCredentials(row.secrets),
  };
}

const TWILIO_SIGNATURE_RE = /^[A-Za-z0-9+/]{27}=$/;
const TWILIO_VOICE_INTEGRATION_TYPES = [
  "twilio",
  "twilio_voice",
  "voice",
] as const;
const TWILIO_SMS_INTEGRATION_TYPES = ["twilio", "twilio_sms", "sms"] as const;
const TWILIO_INTEGRATION_TYPES = [
  "twilio",
  "twilio_voice",
  "twilio_sms",
  "voice",
  "sms",
] as const;

/**
 * Twilio webhook signature: base64(HMAC-SHA1(authToken, url + sorted form key/value pairs)).
 * Validates exact base64 SHA-1 length before constant-time comparison (ADR-009).
 */
export function verifyTwilioSignature(
  url: string,
  raw: string,
  signature: string,
  authToken: string,
): boolean {
  if (!url || !authToken || !TWILIO_SIGNATURE_RE.test(signature)) return false;
  const entries = [...new URLSearchParams(raw).entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  let payload = url;
  for (const [key, value] of entries) {
    payload += key + value;
  }
  const expected = createHmac("sha1", authToken)
    .update(payload)
    .digest("base64");
  return safeEqual(signature, expected);
}

function createTwilioWebhook(
  name: string,
  integrationTypes: readonly string[],
): SignedVerifier<IntegrationCredential> {
  return {
    name,
    locate: ({ raw, params }) =>
      locateIntegration(params, `${name}:${digest(raw)}`),
    verify: async (db, { url, raw, headers, params }) => {
      const { credential, secrets } = await pathIntegrationIn(
        db,
        params,
        integrationTypes,
      );
      const authToken = secrets?.authToken;
      if (
        typeof authToken !== "string" ||
        !verifyTwilioSignature(
          url,
          raw,
          headers.get("x-twilio-signature") ?? "",
          authToken,
        )
      )
        throw unauthorized();
      return credential;
    },
  };
}

/**
 * SignedVerifier for Twilio Voice webhooks. Restricts `integrationType` strictly to
 * voice-capable Twilio integrations so SMS credentials cannot be confused with Voice.
 */
export const twilioVoiceWebhook: SignedVerifier<IntegrationCredential> =
  createTwilioWebhook("twilio-voice-webhook", TWILIO_VOICE_INTEGRATION_TYPES);

/**
 * SignedVerifier for Twilio SMS webhooks. Restricts `integrationType` strictly to
 * SMS-capable Twilio integrations so Voice credentials cannot be confused with SMS.
 */
export const twilioSmsWebhook: SignedVerifier<IntegrationCredential> =
  createTwilioWebhook("twilio-sms-webhook", TWILIO_SMS_INTEGRATION_TYPES);

/**
 * Generic SignedVerifier for Twilio webhooks (retained for unit tests; channel routes
 * must use `twilioVoiceWebhook` or `twilioSmsWebhook`).
 */
export const twilioWebhook: SignedVerifier<IntegrationCredential> =
  createTwilioWebhook("twilio-webhook", TWILIO_INTEGRATION_TYPES);

const META_SIGNATURE_RE = /^sha256=[\da-f]{64}$/i;
const META_INTEGRATION_TYPES = [
  "meta",
  "whatsapp",
  "instagram",
  "facebook_messenger",
] as const;

/**
 * Meta webhook signature (`X-Hub-Signature-256`): `sha256=<64-hex>` HMAC-SHA256 over raw body.
 * Validates strict format before constant-time comparison with zero fallback (ADR-009).
 */
export function verifyMetaSignature(
  raw: string,
  signature: string,
  appSecret: string,
): boolean {
  if (!appSecret || !META_SIGNATURE_RE.test(signature)) return false;
  const expected = `sha256=${createHmac("sha256", appSecret).update(raw).digest("hex")}`;
  return safeEqual(signature.toLowerCase(), expected);
}

/**
 * SignedVerifier for Meta (WhatsApp, Instagram, Facebook Messenger) webhooks. Validates
 * `X-Hub-Signature-256` using the integration's sealed `appSecret` via `{ integration: integrationId }`.
 */
export const metaWebhook: SignedVerifier<IntegrationCredential> = {
  name: "meta-webhook",
  locate: ({ raw, params }) => locateIntegration(params, `meta:${digest(raw)}`),
  verify: async (db, { raw, headers, params }) => {
    const { credential, secrets } = await pathIntegrationIn(
      db,
      params,
      META_INTEGRATION_TYPES,
    );
    const appSecret = secrets?.appSecret;
    if (
      typeof appSecret !== "string" ||
      !verifyMetaSignature(
        raw,
        headers.get("x-hub-signature-256") ?? "",
        appSecret,
      )
    )
      throw unauthorized();
    return credential;
  },
};

const DISCORD_TOLERANCE_SECONDS = 5 * 60;
const DISCORD_SIG_HEX_RE = /^[\da-f]{128}$/i;
const DISCORD_PUBKEY_HEX_RE = /^[\da-f]{64}$/i;
const DISCORD_TIMESTAMP_RE = /^\d{1,12}$/;
// ASN.1 SPKI prefix for a raw 32-byte Ed25519 public key (OID 1.3.101.112).
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function discordTimestampValid(timestamp: string, now: number): boolean {
  if (!DISCORD_TIMESTAMP_RE.test(timestamp)) return false;
  const seconds = Number(timestamp);
  return (
    Number.isInteger(seconds) &&
    Math.abs(Math.floor(now / 1000) - seconds) <= DISCORD_TOLERANCE_SECONDS
  );
}

/**
 * Discord Ed25519 webhook signature: verifies `X-Signature-Ed25519` (128-hex) over
 * `timestamp + raw` within a 5-minute replay window using the 64-hex Ed25519 public key.
 */
export function verifyDiscordSignature(
  request: Pick<SignedRequest, "raw" | "headers">,
  publicKeyHex: string,
  now = Date.now(),
): boolean {
  const sigHex = request.headers.get("x-signature-ed25519") ?? "";
  const timestamp = request.headers.get("x-signature-timestamp") ?? "";
  if (
    !discordTimestampValid(timestamp, now) ||
    !DISCORD_SIG_HEX_RE.test(sigHex) ||
    !DISCORD_PUBKEY_HEX_RE.test(publicKeyHex)
  )
    return false;
  try {
    const spki = Buffer.concat([
      ED25519_SPKI_PREFIX,
      Buffer.from(publicKeyHex, "hex"),
    ]);
    const keyObject = createPublicKey({
      key: spki,
      format: "der",
      type: "spki",
    });
    return cryptoVerify(
      null,
      Buffer.from(`${timestamp}${request.raw}`, "utf8"),
      keyObject,
      Buffer.from(sigHex, "hex"),
    );
  } catch {
    return false;
  }
}

/**
 * SignedVerifier for Discord interaction webhooks. Validates Ed25519 signature and 5-minute
 * replay window using the integration's sealed `publicKey` via `{ integration: integrationId }`.
 */
export const discordWebhook: SignedVerifier<IntegrationCredential> = {
  name: "discord-webhook",
  locate: ({ raw, headers, params }) => {
    const sigHex = headers.get("x-signature-ed25519") ?? "";
    const timestamp = headers.get("x-signature-timestamp") ?? "";
    if (
      !discordTimestampValid(timestamp, Date.now()) ||
      !DISCORD_SIG_HEX_RE.test(sigHex)
    )
      throw unauthorized();
    return locateIntegration(
      params,
      `discord:${digest(`${timestamp}:${raw}`)}`,
    );
  },
  verify: async (db, { raw, headers, params }) => {
    const { credential, secrets } = await pathIntegration(
      db,
      params,
      "discord",
    );
    const publicKey = secrets?.publicKey;
    if (
      typeof publicKey !== "string" ||
      !verifyDiscordSignature({ raw, headers }, publicKey)
    )
      throw unauthorized();
    return credential;
  },
};

const SVIX_TOLERANCE_SECONDS = 5 * 60;
const env = (name: string) => process.env[name]?.trim() || "";

/** Svix signature (Resend): base64(HMAC-SHA256(key, `${id}.${timestamp}.${body}`)), any `v1` entry. */
export function verifySvixSignature(
  request: Pick<SignedRequest, "raw" | "headers">,
  secret: string,
  now = Date.now(),
) {
  const header = (name: string) =>
    request.headers.get(`webhook-${name}`) ??
    request.headers.get(`svix-${name}`);
  const id = header("id"),
    timestamp = header("timestamp"),
    signature = header("signature");
  if (!id || !timestamp || !signature || !secret) return null;
  const seconds = Number(timestamp);
  if (
    !Number.isInteger(seconds) ||
    Math.abs(Math.floor(now / 1000) - seconds) > SVIX_TOLERANCE_SECONDS
  )
    return null;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  if (!key.byteLength) return null;
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${request.raw}`)
    .digest("base64");
  const valid = signature
    .split(" ")
    .some(
      (token) => token.startsWith("v1,") && safeEqual(token.slice(3), expected),
    );
  return valid ? id : null;
}

/** The workspace label of an address on the inbound domain: `<label>@domain` or `<label>+<tag>@domain`. */
export function inboundLabel(address: string, domain: string) {
  const match = /<([^<>]+)>\s*$/.exec(address);
  const bare = (match?.[1] ?? address).trim().toLowerCase();
  const at = bare.lastIndexOf("@");
  if (at < 1 || bare.slice(at + 1) !== domain.toLowerCase()) return null;
  const label = bare.slice(0, at).split("+")[0]!;
  return /^[a-z0-9][a-z0-9_-]{0,199}$/.test(label) ? label : null;
}

/**
 * Inbound mail from Resend (decision in inbound/ROUTES.md). `EMAIL_INBOUND_SIGNING_SECRET` checks the
 * Svix signature with a five-minute timestamp window; the signed `webhook-id` is the delivery ID.
 * The workspace is the owner of the receiving address on `EMAIL_INBOUND_DOMAIN`: the first `to`
 * address there names it by ID or slug. The provider signed that address with the message.
 * The route answers 404 while either variable is unset.
 */
export const resendInbound: SignedVerifier = {
  name: "resend-inbound",
  disabled: () =>
    !env("EMAIL_INBOUND_SIGNING_SECRET") || !env("EMAIL_INBOUND_DOMAIN"),
  locate: ({ raw, headers }) => {
    const id = verifySvixSignature(
      { raw, headers },
      env("EMAIL_INBOUND_SIGNING_SECRET"),
    );
    if (!id) throw unauthorized();
    let to: unknown;
    try {
      to = (JSON.parse(raw) as { data?: { to?: unknown } })?.data?.to;
    } catch {
      throw new HTTPException(400, { message: "Invalid JSON" });
    }
    const recipients = (Array.isArray(to) ? to : [to]).filter(
      (value): value is string => typeof value === "string",
    );
    const label = recipients
      .slice(0, 50)
      .map((address) => inboundLabel(address, env("EMAIL_INBOUND_DOMAIN")))
      .find(Boolean);
    if (!label)
      throw new HTTPException(404, {
        message: "No workspace receives mail at this address",
      });
    return { scope: { workspace: label }, deliveryId: id };
  },
};

/** A key for one purpose, derived from an instance secret. Null while the secret is unset. */
const derivedKey = (secret: string, purpose: string) =>
  secret ? createHmac("sha256", secret).update(purpose).digest() : null;
const eventsSecret = () =>
  env("EMAIL_EVENTS_SIGNING_SECRET") || env("EMAIL_INBOUND_SIGNING_SECRET");
const tagKey = () => derivedKey(eventsSecret(), "quills-mail-tags");
const tagSignature = (key: Buffer, workspaceId: string, logId: string) =>
  createHmac("sha256", key)
    .update(`${workspaceId}\0${logId}`)
    .digest("hex")
    .slice(0, 32);

/**
 * Provider tags for one outbound mail: its workspace and `email_log` row, and an HMAC over both.
 * Resend returns them with the mail's delivery events. The HMAC proves that this instance wrote
 * them, so another sender on the same provider account cannot name a workspace. Empty while no
 * events secret is set: the events route is then off.
 */
export function mailTags(workspaceId: string, logId: string) {
  const key = tagKey();
  if (!key) return [];
  return [
    { name: "kaneo_workspace", value: workspaceId },
    { name: "kaneo_log", value: logId },
    { name: "kaneo_sig", value: tagSignature(key, workspaceId, logId) },
  ];
}

/** The workspace and log row of verified tags, in Resend's map or list form, or null. */
export function readMailTags(tags: unknown) {
  const entries: [unknown, unknown][] = Array.isArray(tags)
    ? tags.map((tag) => [
        (tag as { name?: unknown })?.name,
        (tag as { value?: unknown })?.value,
      ])
    : tags && typeof tags === "object"
      ? Object.entries(tags)
      : [];
  const value = (name: string) => {
    const found = entries.find(([key]) => key === name)?.[1];
    return typeof found === "string" ? found : "";
  };
  const workspaceId = value("kaneo_workspace");
  const logId = value("kaneo_log");
  const key = tagKey();
  if (!key || !workspaceId || !isTypeId(logId, "emaillog")) return null;
  return safeEqual(value("kaneo_sig"), tagSignature(key, workspaceId, logId))
    ? { workspaceId, logId }
    : null;
}

/**
 * Delivery events from Resend (bounced, complained). `EMAIL_EVENTS_SIGNING_SECRET`, else the inbound
 * secret, checks the Svix signature; the signed `webhook-id` is the delivery ID. The workspace comes
 * from the mail's own tags, which this instance wrote and signed when it sent (`mailTags`).
 */
export const resendEvents: SignedVerifier = {
  name: "resend-events",
  disabled: () => !eventsSecret(),
  locate: ({ raw, headers }) => {
    const id = verifySvixSignature({ raw, headers }, eventsSecret());
    if (!id) throw unauthorized();
    let tags: unknown;
    try {
      tags = (JSON.parse(raw) as { data?: { tags?: unknown } })?.data?.tags;
    } catch {
      throw new HTTPException(400, { message: "Invalid JSON" });
    }
    const sent = readMailTags(tags);
    if (!sent)
      throw new HTTPException(404, {
        message: "No workspace sent this mail",
      });
    return {
      scope: { workspace: sent.workspaceId },
      deliveryId: id,
      claims: { logId: sent.logId },
    };
  },
};

const replyKey = () =>
  derivedKey(env("EMAIL_INBOUND_SIGNING_SECRET"), "quills-reply-address");
/** 12 base-36 characters (about 62 bits) of the HMAC: a local part stays case-insensitive. */
const replyTag = (key: Buffer, workspaceId: string, conversationId: string) =>
  BigInt(
    `0x${createHmac("sha256", key).update(`${workspaceId}\0${conversationId}`).digest("hex")}`,
  )
    .toString(36)
    .padStart(12, "0")
    .slice(0, 12);

/**
 * The reply address of a conversation: `<workspace slug>+c<conversation ID suffix><tag>@<inbound
 * domain>`. The slug routes the mail (`resendInbound`); workspace IDs are mixed-case and 32
 * characters, too long for a local part and lost to lower-casing. The tag is an HMAC over the
 * workspace ID and the conversation, so a reply address cannot be forged for another conversation
 * or workspace. Null while inbound mail is not configured, for a slug that is not lower-case, and
 * when the local part would pass the 64 characters of RFC 5321 (a slug of more than 24 characters).
 */
export function replyAddress(
  workspace: { id: string; slug: string },
  conversationId: string,
) {
  const key = replyKey();
  const domain = env("EMAIL_INBOUND_DOMAIN").toLowerCase();
  const suffix = conversationId.slice(conversationId.lastIndexOf("_") + 1);
  if (
    !key ||
    !domain ||
    !isTypeId(conversationId, "conversation") ||
    !/^[a-z0-9][a-z0-9_-]*$/.test(workspace.slug)
  )
    return null;
  const local = `${workspace.slug}+c${suffix}${replyTag(key, workspace.id, conversationId)}`;
  return local.length <= 64 ? `${local}@${domain}` : null;
}

/**
 * The conversation that a verified reply address among `addresses` names in this workspace (its ID,
 * as resolved from the label), or null.
 */
export function replyAddressConversation(
  addresses: readonly string[],
  workspaceId: string,
) {
  const key = replyKey();
  const domain = env("EMAIL_INBOUND_DOMAIN").toLowerCase();
  if (!key || !domain) return null;
  for (const address of addresses.slice(0, 50)) {
    const bare = (/<([^<>]+)>\s*$/.exec(address)?.[1] ?? address)
      .trim()
      .toLowerCase();
    const match =
      /^([a-z0-9][a-z0-9_-]*)\+c([0-9a-z]{26})([0-9a-z]{12})@(.+)$/.exec(bare);
    if (!match || match[4] !== domain) continue;
    const conversationId = `conversation_${match[2]}`;
    if (
      isTypeId(conversationId, "conversation") &&
      safeEqual(match[3]!, replyTag(key, workspaceId, conversationId))
    )
      return conversationId;
  }
  return null;
}

/**
 * The signed reply address of a post notification (`<slug>+p<post><tag>@domain`, gap G-27): a
 * subscriber's reply by mail becomes a comment. Null without inbound mail or for a long slug.
 * The tag binds the post to this workspace, as for a conversation.
 */
export function postReplyAddress(
  workspace: { id: string; slug: string },
  postId: string,
) {
  const key = replyKey();
  const domain = env("EMAIL_INBOUND_DOMAIN").toLowerCase();
  const suffix = postId.slice(postId.lastIndexOf("_") + 1);
  if (
    !key ||
    !domain ||
    !isTypeId(postId, "post") ||
    !/^[a-z0-9][a-z0-9_-]*$/.test(workspace.slug)
  )
    return null;
  const local = `${workspace.slug}+p${suffix}${replyTag(key, workspace.id, postId)}`;
  return local.length <= 64 ? `${local}@${domain}` : null;
}

/** The post that a verified post reply address among `addresses` names in this workspace, or null. */
export function replyAddressPost(
  addresses: readonly string[],
  workspaceId: string,
) {
  const key = replyKey();
  const domain = env("EMAIL_INBOUND_DOMAIN").toLowerCase();
  if (!key || !domain) return null;
  for (const address of addresses.slice(0, 50)) {
    const bare = (/<([^<>]+)>\s*$/.exec(address)?.[1] ?? address)
      .trim()
      .toLowerCase();
    const match =
      /^([a-z0-9][a-z0-9_-]*)\+p([0-9a-z]{26})([0-9a-z]{12})@(.+)$/.exec(bare);
    if (!match || match[4] !== domain) continue;
    const postId = `post_${match[2]}`;
    if (
      isTypeId(postId, "post") &&
      safeEqual(match[3]!, replyTag(key, workspaceId, postId))
    )
      return postId;
  }
  return null;
}

/**
 * A six-digit address verification code (widget/contact-email.ts). It is derived from the workspace's
 * widget secret and the pending request, so no code is stored and the mail worker can send the
 * same code again after a failed attempt. A new request (new nonce) or a rotated secret changes it.
 */
export function contactEmailCode(
  widgetSecret: string,
  request: {
    principalId: string;
    purpose: string;
    email: string;
    nonce: string;
  },
) {
  const digest = createHmac("sha256", widgetSecret)
    .update(
      `quills-contact-email\0${request.principalId}\0${request.purpose}\0${request.email}\0${request.nonce}`,
    )
    .digest();
  return String(digest.readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

/** The host of the Message-IDs this instance mints: the inbound domain, else the sender's domain. */
function messageIdHost() {
  const from = env("EMAIL_FROM");
  const sender = /([^<>\s@]+@[^<>\s@]+)>?\s*$/.exec(from)?.[1] ?? "";
  return (
    env("EMAIL_INBOUND_DOMAIN") || sender.slice(sender.indexOf("@") + 1)
  ).toLowerCase();
}

/** The Message-ID of an outbound mail about a message: deterministic, so every retry names it the same. */
export function outboundMessageId(messageId: string) {
  const host = messageIdHost();
  return host ? `<${messageId}@${host}>` : undefined;
}

/** The message IDs that this instance's own Message-IDs among `ids` name. A malformed ID names none. */
export function ownMessageIds(ids: readonly string[]) {
  const host = messageIdHost();
  return ids.flatMap((id) => {
    const match = /^<(conversation_msg_[0-9a-z]{26})@([^<>\s]+)>$/.exec(
      id.trim().toLowerCase(),
    );
    return match &&
      host &&
      match[2] === host &&
      isTypeId(match[1]!, "conversation_msg")
      ? [match[1]!]
      : [];
  });
}

/**
 * The plain-text body of a received mail. Resend's `email.received` event carries metadata only, so
 * the body comes from its Received Emails API with the instance Resend key. Null without a key or
 * when Resend no longer has the mail; another failure throws, so the provider redelivers.
 */
export interface ReceivedEmailAttachmentInput {
  id?: string;
  filename: string;
  contentType: string;
  contentId?: string;
  disposition?: string;
  contentBase64?: string;
  downloadUrl?: string;
}

export interface ReceivedEmailPayload {
  text: string | null;
  html: string | null;
  cc: string[];
  replyTo: string[];
  headers: Record<string, string> | { name: string; value: string }[] | null;
  attachments: ReceivedEmailAttachmentInput[];
}

export interface StoredInboundFile {
  storageKey: string;
  name: string;
  contentType: string;
  size: number;
  sha256: string;
  contentId: string | null;
  inline: boolean;
  placeholder: string | null;
}

const MAX_INBOUND_FILE_BYTES = 10 * 1024 * 1024;
const MAX_INBOUND_TOTAL_BYTES = 25 * 1024 * 1024;

function extensionForMime(contentType: string, filename: string): string {
  const extMatch = /\.([a-z0-9]{1,8})$/i.exec(filename);
  if (extMatch) return extMatch[1]!.toLowerCase();
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "application/pdf": "pdf",
    "text/plain": "txt",
    "text/csv": "csv",
  };
  return map[contentType.toLowerCase()] ?? "bin";
}

/**
 * Uploads verified inbound email attachment bytes to object storage outside any
 * database transaction. Returns null when object storage is not configured or
 * the file exceeds the size budget.
 */
export async function storeInboundEmailAttachments(
  workspaceId: string,
  items: readonly {
    filename: string;
    contentType: string;
    bytes: Uint8Array;
    contentId?: string | null;
    inline?: boolean;
    placeholder?: string | null;
  }[],
): Promise<StoredInboundFile[]> {
  if (!isQuillsStorageConfigured() || items.length === 0) return [];
  const stored: StoredInboundFile[] = [];
  let total = 0;
  for (const item of items.slice(0, 10)) {
    if (
      item.bytes.byteLength === 0 ||
      item.bytes.byteLength > MAX_INBOUND_FILE_BYTES ||
      total + item.bytes.byteLength > MAX_INBOUND_TOTAL_BYTES
    ) {
      continue;
    }
    const ext = extensionForMime(item.contentType, item.filename);
    const key = inboundEmailFileKey(workspaceId, ext);
    await putObject(key, item.bytes, item.contentType);
    await registerInboundStorageObject(workspaceId, key);
    const sha256 = createHash("sha256").update(item.bytes).digest("hex");
    total += item.bytes.byteLength;
    stored.push({
      storageKey: key,
      name: item.filename.slice(0, 255) || `attachment.${ext}`,
      contentType: item.contentType,
      size: item.bytes.byteLength,
      sha256,
      contentId: item.contentId ?? null,
      inline: Boolean(item.inline),
      placeholder: item.placeholder ?? null,
    });
  }
  return stored;
}

/**
 * Fetches full received email metadata, HTML, text, CCs, headers, and attachment descriptors
 * from Resend's Received Emails API (outside any DB transaction).
 */
export async function fetchReceivedEmail(
  emailId: string,
): Promise<ReceivedEmailPayload | null> {
  const key = resendApiKey();
  if (!key || !/^[A-Za-z0-9_-]{1,200}$/.test(emailId)) return null;
  try {
    const mail = (await providerJson(
      `https://api.resend.com/emails/receiving/${emailId}`,
      { headers: { authorization: `Bearer ${key}` } },
    )) as {
      text?: unknown;
      html?: unknown;
      cc?: unknown;
      reply_to?: unknown;
      headers?: unknown;
      attachments?: unknown;
    } | null;
    if (!mail) return null;
    const cc = Array.isArray(mail.cc)
      ? mail.cc.filter((x): x is string => typeof x === "string")
      : [];
    const replyTo = Array.isArray(mail.reply_to)
      ? mail.reply_to.filter((x): x is string => typeof x === "string")
      : [];
    const rawAttachments = Array.isArray(mail.attachments)
      ? mail.attachments
      : [];
    const attachments: ReceivedEmailAttachmentInput[] = [];
    for (const att of rawAttachments.slice(0, 10)) {
      if (!att || typeof att !== "object") continue;
      const rec = att as Record<string, unknown>;
      const filename =
        typeof rec.filename === "string" && rec.filename.trim()
          ? rec.filename.trim()
          : "attachment";
      const contentType =
        typeof rec.content_type === "string" && rec.content_type.trim()
          ? rec.content_type.trim()
          : "application/octet-stream";
      attachments.push({
        id: typeof rec.id === "string" ? rec.id : undefined,
        filename,
        contentType,
        contentId:
          typeof rec.content_id === "string" ? rec.content_id : undefined,
        disposition:
          typeof rec.content_disposition === "string"
            ? rec.content_disposition
            : undefined,
        downloadUrl:
          typeof rec.download_url === "string" ? rec.download_url : undefined,
      });
    }
    return {
      text: typeof mail.text === "string" ? mail.text : null,
      html: typeof mail.html === "string" ? mail.html : null,
      cc,
      replyTo,
      headers:
        mail.headers && typeof mail.headers === "object"
          ? (mail.headers as ReceivedEmailPayload["headers"])
          : null,
      attachments,
    };
  } catch (error) {
    if (error instanceof ProviderCallError && error.status === 404) return null;
    throw error;
  }
}

async function readBoundedResponseBytes(
  response: Response,
  limit: number,
): Promise<Uint8Array | null> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) {
    await response.body?.cancel().catch(() => {});
    return null;
  }
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** Downloads a Resend attachment binary payload using SSRF protection and a bounded stream (outside DB tx). */
export async function downloadResendAttachment(
  emailId: string,
  attachment: ReceivedEmailAttachmentInput,
): Promise<Uint8Array | null> {
  if (attachment.contentBase64) {
    const buf = Buffer.from(attachment.contentBase64, "base64");
    return buf.byteLength <= MAX_INBOUND_FILE_BYTES
      ? new Uint8Array(buf)
      : null;
  }
  const key = resendApiKey();
  if (!key) return null;
  let targetUrl: URL | null = null;
  if (attachment.downloadUrl && attachment.downloadUrl.startsWith("https://")) {
    try {
      targetUrl = new URL(attachment.downloadUrl);
    } catch {
      return null;
    }
  } else if (
    /^[A-Za-z0-9_-]{1,200}$/.test(emailId) &&
    attachment.id &&
    /^[A-Za-z0-9_-]{1,200}$/.test(attachment.id)
  ) {
    targetUrl = new URL(
      `https://api.resend.com/emails/receiving/${emailId}/attachments/${attachment.id}`,
    );
  }
  if (!targetUrl || targetUrl.protocol !== "https:") return null;
  try {
    await assertPublicDestination(targetUrl.toString(), "Attachment");
  } catch {
    return null;
  }
  const response = await destinationFetch(targetUrl.toString(), {
    headers:
      targetUrl.origin === "https://api.resend.com"
        ? { authorization: `Bearer ${key}` }
        : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return null;
  }
  return readBoundedResponseBytes(response, MAX_INBOUND_FILE_BYTES);
}

/** OAuth state lifetime: the provider redirect must come back within ten minutes. */
const STATE_TTL_MS = 10 * 60 * 1000;
function stateKey() {
  const secret = resolveFileSecret(
    "NOTIFICATION_SECRET_ENCRYPTION_KEY",
  )?.trim();
  if (!secret)
    throw new HTTPException(409, {
      message:
        "Set NOTIFICATION_SECRET_ENCRYPTION_KEY to connect an integration.",
    });
  return createHmac("sha256", secret).update("quills-oauth-state").digest();
}
const sign = (payload: string) =>
  createHmac("sha256", stateKey()).update(payload).digest("base64url");

/**
 * A signed, expiring OAuth state that binds the redirect to the teammate who started it, the
 * workspace and the provider. The callback accepts each state once (its nonce is the delivery ID).
 * `fields` are the provider's connect fields (a Zendesk subdomain): the signature covers them too.
 */
export function mintOAuthState(
  claims: {
    workspaceId: string;
    userId: string;
    type: string;
    fields?: Record<string, string>;
  },
  ttlMs = STATE_TTL_MS,
) {
  const payload = Buffer.from(
    JSON.stringify({
      w: claims.workspaceId,
      u: claims.userId,
      t: claims.type,
      n: randomBytes(16).toString("base64url"),
      e: Date.now() + ttlMs,
      ...(claims.fields &&
        Object.keys(claims.fields).length > 0 && { f: claims.fields }),
    }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function readState(state: string, expired = false) {
  const [payload, signature, extra] = state.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  if (!safeEqual(signature, sign(payload))) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      w?: unknown;
      u?: unknown;
      t?: unknown;
      n?: unknown;
      e?: unknown;
      f?: unknown;
    };
    if (
      typeof value.w !== "string" ||
      typeof value.u !== "string" ||
      typeof value.t !== "string" ||
      typeof value.n !== "string" ||
      typeof value.e !== "number" ||
      (!expired && Date.now() > value.e) ||
      (value.f !== undefined &&
        (typeof value.f !== "object" ||
          value.f === null ||
          Object.values(value.f).some((field) => typeof field !== "string")))
    )
      return null;
    return {
      w: value.w,
      u: value.u,
      t: value.t,
      n: value.n,
      f: value.f as Record<string, string> | undefined,
    };
  } catch {
    return null;
  }
}

/**
 * The OAuth redirect back from a provider (`?code&state`). The state must carry a valid signature,
 * be unexpired, name this provider, and belong to the Kaneo account of the current session, which
 * must still hold `quills:manage_settings` in the state's workspace. The workspace is the state's.
 */
export const oauthState: SignedVerifier = {
  name: "oauth-state",
  locate: async ({ query, params, headers }) => {
    const state = readState(query.state ?? "");
    if (!state || state.t !== params.type) throw unauthorized();
    // Loaded on demand so that other routes and their tests never load Better Auth.
    const { getUserSession } = await import("../../utils/get-user-session");
    // getUserSession drops x-api-key: an API key never completes an OAuth redirect.
    const session = await getUserSession(headers).catch((error: unknown) => {
      // A rejected credential is no session; anything else is a server failure.
      if (
        error instanceof APIError &&
        typeof error.statusCode === "number" &&
        error.statusCode < 500
      )
        return null;
      throw error;
    });
    if (!session?.user?.id || session.user.id !== state.u) throw unauthorized();
    if (!(await memberHoldsQuillsAction(state.w, state.u, "manage_settings")))
      throw new HTTPException(403, { message: "Insufficient permission" });
    return {
      scope: { workspace: state.w },
      deliveryId: `oauth:${state.n}`,
      claims: {
        userId: state.u,
        type: state.t,
        ...(state.f && { fields: JSON.stringify(state.f) }),
      },
    };
  },
};

/**
 * The bridge page of a fragment provider (integrations/oauth.ts). The page holds no data: it removes
 * the token from the address and posts it to the callback, which runs every `oauthState` check. So
 * the page needs only a state that this instance signed for this provider, also an expired one or
 * one from another session: the page still removes the token, and the post then fails. Its receipt is
 * its own, so opening the page does not use the state up.
 */
export const oauthBridge: SignedVerifier = {
  name: "oauth-bridge",
  locate: ({ query, params }) => {
    const state = readState(query.state ?? "", true);
    if (!state || state.t !== params.type) throw unauthorized();
    return { scope: { workspace: state.w }, deliveryId: `oauth:${state.n}` };
  },
};

/**
 * The internal caller (job wake): `Authorization: Bearer $QUILLS_INTERNAL_TOKEN`, compared in
 * constant time. Undefined when the variable is unset: the route is then 404.
 */
export function internalTokenValid(headers: Headers) {
  const token = env("QUILLS_INTERNAL_TOKEN");
  if (!token) return undefined;
  const given = /^Bearer\s+(\S+)$/i.exec(headers.get("authorization") ?? "");
  return safeEqual(given?.[1] ?? "", token);
}

const RESUME_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Mints a signed, 7-day resume token embedded in widget continuation emails (#319)
 * so a customer clicking "Continue in chat" resumes their exact conversation.
 */
export function mintWidgetResumeToken(
  workspaceId: string,
  conversationId: string,
  principalId: string,
  widgetSecret: string,
): string {
  const exp = Math.floor(Date.now() / 1000) + RESUME_TTL_SECONDS;
  const payload = Buffer.from(
    JSON.stringify({ w: workspaceId, c: conversationId, p: principalId, exp }),
  ).toString("base64url");
  const sig = createHmac("sha256", widgetSecret)
    .update(`widget-resume:${payload}`)
    .digest("base64url");
  return `${payload}.${sig}`;
}

/** Verifies a widget resume token against the workspace's widget secret and expiry. */
export function verifyWidgetResumeToken(
  token: string,
  workspaceId: string,
  widgetSecret: string,
): { conversationId: string; principalId: string } | null {
  const dot = token.indexOf(".");
  if (dot <= 0 || dot === token.length - 1) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac("sha256", widgetSecret)
    .update(`widget-resume:${payload}`)
    .digest("base64url");
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { w?: unknown; c?: unknown; p?: unknown; exp?: unknown };
    if (
      parsed.w !== workspaceId ||
      typeof parsed.c !== "string" ||
      typeof parsed.p !== "string" ||
      !parsed.c.startsWith("conversation_") ||
      !parsed.p.startsWith("principal_") ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return { conversationId: parsed.c, principalId: parsed.p };
  } catch {
    return null;
  }
}

const MAILBOX_STATE_DOMAIN = "mailbox-oauth-v2:";
const MAILBOX_STATE_TTL_MS = 10 * 60_000;

function mailboxStateKey(): Buffer {
  return createHash("sha256")
    .update(MAILBOX_STATE_DOMAIN)
    .update(sign(MAILBOX_STATE_DOMAIN))
    .digest();
}

/**
 * Mints a domain-separated, single-use AES-256-GCM encrypted & authenticated state token
 * for Gmail/Microsoft 365 mailbox OAuth (#301) so PKCE `codeVerifier` is never exposed in URLs.
 */
export function mintMailboxOAuthState(
  claims: {
    workspaceId: string;
    userId: string;
    provider: "gmail" | "microsoft365";
    accountKind: "shared" | "private";
    codeVerifier: string;
    reconnectMailboxId?: string;
    tenantId?: string;
    mailboxPath?: string;
  },
  ttlMs = MAILBOX_STATE_TTL_MS,
): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", mailboxStateKey(), iv);
  cipher.setAAD(Buffer.from(MAILBOX_STATE_DOMAIN, "utf8"));
  const plaintext = Buffer.from(
    JSON.stringify({
      k: "mbx_oauth",
      w: claims.workspaceId,
      u: claims.userId,
      p: claims.provider,
      a: claims.accountKind,
      c: claims.codeVerifier,
      ...(claims.reconnectMailboxId ? { m: claims.reconnectMailboxId } : {}),
      ...(claims.tenantId ? { t: claims.tenantId } : {}),
      ...(claims.mailboxPath ? { mp: claims.mailboxPath } : {}),
      n: randomBytes(16).toString("base64url"),
      e: Date.now() + ttlMs,
    }),
    "utf8",
  );
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v2.${iv.toString("base64url")}.${ciphertext.toString("base64url")}.${tag.toString("base64url")}`;
}

const mailboxStateSchema = zodSchema.object({
  k: zodSchema.literal("mbx_oauth"),
  w: zodSchema.string().min(1),
  u: zodSchema.string().min(1),
  p: zodSchema.enum(["gmail", "microsoft365"]),
  a: zodSchema.enum(["shared", "private"]),
  c: zodSchema.string().min(1),
  n: zodSchema.string().min(1),
  e: zodSchema.number(),
  m: zodSchema.string().optional(),
  t: zodSchema.string().optional(),
  mp: zodSchema.string().optional(),
});

function readMailboxOAuthState(state: string) {
  const [version, ivB64, ctB64, tagB64, extra] = state.split(".");
  if (version !== "v2" || !ivB64 || !ctB64 || !tagB64 || extra !== undefined) {
    return null;
  }
  try {
    const iv = Buffer.from(ivB64, "base64url");
    const ciphertext = Buffer.from(ctB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    if (iv.length !== 12 || tag.length !== 16) return null;
    const decipher = createDecipheriv("aes-256-gcm", mailboxStateKey(), iv);
    decipher.setAAD(Buffer.from(MAILBOX_STATE_DOMAIN, "utf8"));
    decipher.setAuthTag(tag);
    const json = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
    const parsed = mailboxStateSchema.safeParse(JSON.parse(json));
    if (!parsed.success || Date.now() > parsed.data.e) return null;
    const d = parsed.data;
    return {
      workspaceId: d.w,
      userId: d.u,
      provider: d.p,
      accountKind: d.a,
      codeVerifier: d.c,
      reconnectMailboxId: d.m,
      tenantId: d.t,
      mailboxPath: d.mp,
      nonce: d.n,
    };
  } catch {
    return null;
  }
}

/**
 * SignedVerifier for `/signed/mailboxes/{provider}/callback`:
 * Verifies domain-separated HMAC state, unexpired TTL, Better Auth browser session (no API keys),
 * and `quills:manage_settings` (shared) or `quills:update` (private).
 */
export const mailboxOAuthState: SignedVerifier = {
  name: "mailbox-oauth-state",
  locate: async ({ query, params, headers }) => {
    const state = readMailboxOAuthState(query.state ?? "");
    if (!state || state.provider !== params.provider) throw unauthorized();
    const { getUserSession } = await import("../../utils/get-user-session");
    const session = await getUserSession(headers).catch((error: unknown) => {
      if (
        error instanceof APIError &&
        typeof error.statusCode === "number" &&
        error.statusCode < 500
      ) {
        return null;
      }
      throw error;
    });
    if (!session?.user?.id || session.user.id !== state.userId) {
      throw unauthorized();
    }
    const requiredAction =
      state.accountKind === "shared" ? "manage_settings" : "update";
    if (
      !(await memberHoldsQuillsAction(
        state.workspaceId,
        state.userId,
        requiredAction,
      ))
    ) {
      throw new HTTPException(403, { message: "Insufficient permission" });
    }
    return {
      scope: { workspace: state.workspaceId },
      deliveryId: `mailbox-oauth:${state.nonce}`,
      claims: {
        userId: state.userId,
        provider: state.provider,
        accountKind: state.accountKind,
        codeVerifier: state.codeVerifier,
        ...(state.reconnectMailboxId
          ? { reconnectMailboxId: state.reconnectMailboxId }
          : {}),
        ...(state.tenantId ? { tenantId: state.tenantId } : {}),
        ...(state.mailboxPath ? { mailboxPath: state.mailboxPath } : {}),
      },
    };
  },
};
