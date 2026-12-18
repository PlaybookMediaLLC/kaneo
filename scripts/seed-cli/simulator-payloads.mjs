import {
  createHmac,
  createPublicKey,
  generateKeyPairSync,
  randomUUID,
  sign,
} from "node:crypto";

export const LOCAL_TEST_SECRETS = {
  voice: "local-dev-simulator-twilio-voice-token",
  sms: "local-dev-simulator-twilio-sms-token",
  whatsapp: "local-dev-simulator-meta-app-secret",
};
const SECRET_ENV = {
  voice: "SIMULATOR_TWILIO_AUTH_TOKEN",
  sms: "SIMULATOR_TWILIO_SMS_TOKEN",
  whatsapp: "SIMULATOR_META_APP_SECRET",
};
export const resolveChannelSecret = (ch, secret, env = {}) =>
  secret || env[SECRET_ENV[ch]] || LOCAL_TEST_SECRETS[ch];

export const DEMO_CHANNEL_DEFAULTS = {
  voice: {
    phone: "+14155550190",
    from: "+14155550148",
    sid: "AC0000000000000000000000000000DEMO",
  },
  whatsapp: {
    ext: "102938475610293",
    phone: "+14155550191",
    from: "14155550177",
    name: "Maya Patel",
  },
  sms: {
    ext: "AC0000000000000000000000000000SMS1",
    phone: "+14155550192",
    from: "+14155550164",
    name: "Jordan Rivera",
  },
  discord: {
    ext: "123456789012345678",
    guild: "987654321098765432",
    ch: "112233445566778899",
    uid: "884422110099887766",
    name: "alex_dev",
  },
};

const shortId = () => randomUUID().replace(/-/g, "").slice(0, 12);
const textOr = (val, fb) => val?.trim() || fb;

export function signTwilioRequest(authToken, fullUrl, params = {}) {
  if (!authToken || !fullUrl) throw new Error("Missing authToken or fullUrl");
  const raw =
    params instanceof URLSearchParams ? params : new URLSearchParams(params);
  const sorted = [...raw.entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  const data = sorted.reduce((acc, [k, v]) => acc + k + v, fullUrl);
  return createHmac("sha1", authToken).update(data).digest("base64");
}

export function signMetaPayload(appSecret, rawBody) {
  if (!appSecret) throw new Error("Missing appSecret");
  const hex = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  return `sha256=${hex}`;
}

export function signCreemPayload(secret, rawBody) {
  if (!secret) throw new Error("Missing secret");
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function generateDiscordPingRequest(opts = {}) {
  const input = opts.body ?? { type: 1 };
  const rawBody = typeof input === "string" ? input : JSON.stringify(input);
  const pair = opts.privateKey
    ? {
        privateKey: opts.privateKey,
        publicKey: createPublicKey(opts.privateKey),
      }
    : generateKeyPairSync("ed25519");
  const timestamp = String(opts.timestamp ?? Math.floor(Date.now() / 1000));
  const buf = Buffer.from(`${timestamp}${rawBody}`);
  const signatureHex = sign(null, buf, pair.privateKey).toString("hex");
  const spki = pair.publicKey.export({ format: "der", type: "spki" });
  const publicKeyHex = spki.subarray(-32).toString("hex");
  const headers = {
    "Content-Type": "application/json",
    "X-Signature-Ed25519": signatureHex,
    "X-Signature-Timestamp": timestamp,
  };
  const body = typeof input === "string" ? JSON.parse(input) : input;
  return { body, rawBody, timestamp, signatureHex, publicKeyHex, headers };
}

export function buildEmailPayload(o = {}) {
  const body = textOr(o.messageText, "Hi Albus support, need a PDF receipt.");
  return {
    from: o.from ?? "customer-sim@example.test",
    to: o.to ?? "support@albus-demo.example.test",
    subject: o.subject ?? `Support inquiry #${shortId()}`,
    body,
  };
}

export function formatSmtpMessage({ from, to, subject, body }) {
  const lines = String(body ?? "")
    .replace(/\r?\n/g, "\r\n")
    .split("\r\n");
  const safe = lines.map((l) => (l.startsWith(".") ? `.${l}` : l)).join("\r\n");
  const hdrs = `From: ${from}\r\nTo: ${to}\r\nSubject: ${subject}\r\nDate: ${new Date().toUTCString()}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8`;
  return `${hdrs}\r\n\r\n${safe}\r\n.\r\n`;
}

export function buildConversationPayload(o = {}) {
  const content = textOr(o.messageText, "Hi! Confirming widget SSO settings.");
  const idempotencyKey = o.idempotencyKey ?? `sim_${randomUUID()}`;
  return { content, idempotencyKey, attachmentIds: [] };
}

export function buildTwilioVoicePayload(o = {}) {
  const d = DEMO_CHANNEL_DEFAULTS.voice;
  const SpeechResult = textOr(o.messageText, "Invoice shows two extra seats.");
  return {
    CallSid: o.callSid ?? `CAsim${shortId()}`,
    From: o.from ?? d.from,
    To: o.to ?? d.phone,
    CallStatus: "in-progress",
    Direction: "inbound",
    SpeechResult,
    Confidence: "0.96",
  };
}

export function buildWhatsAppPayload(o = {}) {
  const d = DEMO_CHANNEL_DEFAULTS.whatsapp;
  const from = o.from ?? d.from;
  const body = textOr(o.messageText, "Can you enable SCIM for our workspace?");
  const ts = o.timestamp ?? String(Math.floor(Date.now() / 1000));
  const id = o.messageId ?? `wamid.sim_${shortId()}`;
  const msg = { id, from, timestamp: ts, type: "text", text: { body } };
  const contact = { wa_id: from, profile: { name: o.senderName ?? d.name } };
  const change = {
    field: "messages",
    value: { contacts: [contact], messages: [msg] },
  };
  return {
    object: "whatsapp_business_account",
    entry: [{ id: o.entryId ?? d.ext, changes: [change] }],
  };
}

export function buildTwilioSmsPayload(o = {}) {
  const d = DEMO_CHANNEL_DEFAULTS.sms;
  const Body = textOr(o.messageText, "How do I rotate our webhook secret?");
  return {
    MessageSid: o.messageSid ?? `SMsim${shortId()}`,
    From: o.from ?? d.from,
    To: o.to ?? d.phone,
    Body,
    ProfileName: o.profileName ?? d.name,
    NumMedia: "0",
  };
}

export function buildDiscordInteractionPayload(o = {}) {
  const value = o.messageText?.trim();
  if (!value) return { type: 1 };
  const d = DEMO_CHANNEL_DEFAULTS.discord;
  const user = { id: o.authorId ?? d.uid, username: o.authorName ?? d.name };
  const data = { name: "support", options: [{ name: "message", value }] };
  return {
    type: 2,
    id: o.interactionId ?? `sim_disc_${shortId()}`,
    channel_id: o.channelId ?? d.ch,
    member: { user },
    data,
  };
}

export function buildBillingCreditsPayload(o = {}) {
  const workspaceId = o.workspaceId ?? "quills_portal_demo";
  const metadata = { workspaceId, kind: "ai_replies_1000" };
  return {
    id: o.eventId ?? `evt_sim_${shortId()}`,
    type: "checkout.completed",
    data: {
      id: o.checkoutId ?? `chk_sim_${shortId()}`,
      status: "completed",
      units: o.units ?? 1,
      metadata,
      product: { id: o.productId ?? "prod_sim_ai_replies_1000" },
      customer: { id: "cust_sim_demo" },
    },
  };
}

export function buildChannelSecretUpdate(ch, cfg, secret) {
  const d = DEMO_CHANNEL_DEFAULTS[ch];
  if (ch === "voice") {
    return {
      provider: "twilio",
      enabled: true,
      phoneNumber: cfg?.phoneNumber || d.phone,
      accountSid: d.sid,
      authToken: secret,
    };
  }
  const key =
    ch === "whatsapp" ? "appSecret" : ch === "sms" ? "authToken" : "publicKey";
  const out = {
    enabled: true,
    externalAccountId: cfg?.externalAccountId || d.ext,
    [key]: secret,
  };
  if (d.phone) out.phoneNumber = cfg?.phoneNumber || d.phone;
  if (d.guild) out.guildId = cfg?.guildId || d.guild;
  return out;
}

export function buildSignedChannelHttpRequest(opts) {
  const { channel, fullUrl, messageText, secret, discord } = opts;
  if (channel === "discord") {
    return { rawBody: discord.rawBody, headers: discord.headers };
  }
  if (channel === "whatsapp") {
    const rawBody = JSON.stringify(buildWhatsAppPayload({ messageText }));
    const sig = signMetaPayload(secret, rawBody);
    return {
      rawBody,
      headers: {
        "Content-Type": "application/json",
        "X-Hub-Signature-256": sig,
      },
    };
  }
  const fn =
    channel === "voice" ? buildTwilioVoicePayload : buildTwilioSmsPayload;
  const rawBody = new URLSearchParams(fn({ messageText })).toString();
  const sig = signTwilioRequest(secret, fullUrl, rawBody);
  return {
    rawBody,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "X-Twilio-Signature": sig,
    },
  };
}
