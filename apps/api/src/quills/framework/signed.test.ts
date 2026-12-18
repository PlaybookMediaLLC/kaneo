import {
  createHmac,
  generateKeyPairSync,
  randomUUID,
  sign as cryptoSign,
} from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { createId, toUuid } from "@kaneo/ids";
import { emailLog } from "../../database/quills/schema/email-log";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  QuillsWorkspaceUnavailable,
  withQuillsSigned,
} from "../../database/quills/client";
import { PgDialect } from "drizzle-orm/pg-core";
import { eq } from "drizzle-orm";
import { postExternalLinks } from "../../database/quills/schema/external-links";
import { integrations } from "../../database/quills/schema/integrations";
import { posts } from "../../database/quills/schema/posts";
import { integrationPlatformCredentials } from "../../database/quills/schema/integrations";
import {
  decryptSecret,
  encryptSecret,
} from "../../notification-preferences/secrets";
import { postStatuses } from "../../database/quills/schema/statuses";
import * as kaneo from "../../database/schema";
import { apiRouter, z } from "../../openapi";
import { buildQuillsRoute } from "./define-route";
import { oauthConnection } from "../integrations/oauth-seed.fixture";
import { post } from "../integrations/seed.fixture";
import quillsRouter from "../index";
import { providerOverrides } from "../integrations/provider-edge.fixture";
import publicRouter from "../public";
import {
  contractApp,
  contractEnv,
  contractSession,
  startContract,
  stopContract,
} from "./contract";
import { memberHoldsQuillsAction, portalAccount } from "./platform-reads";
import {
  discordWebhook,
  inboundLabel,
  mailTags,
  metaWebhook,
  mintOAuthState,
  outboundMessageId,
  ownMessageIds,
  readMailTags,
  replyAddress,
  postReplyAddress,
  replyAddressConversation,
  safeEqual,
  twilioSmsWebhook,
  twilioVoiceWebhook,
  twilioWebhook,
  verifyDiscordSignature,
  verifyMetaSignature,
  verifySvixSignature,
  verifyTwilioSignature,
} from "./signed";

let pool: Pool;
vi.mock("../../database/index", () => ({
  getDatabasePool: () => pool,
  get schema() {
    return kaneo;
  },
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const db = drizzle(pool, { schema: kaneo });
        const value = Reflect.get(db, property);
        return typeof value === "function" ? value.bind(db) : value;
      },
    },
  ),
}));
vi.mock("../../utils/get-user-session", () => ({
  getUserSession: (headers: Headers) => contractSession(headers),
}));
const url = process.env.QUILLS_TEST_DATABASE_URL;

const KEY = Buffer.from("signed-test-key").toString("base64");
const svix = (raw: string, secret = `whsec_${KEY}`, at = Date.now()) => {
  const id = `msg_${randomUUID()}`;
  const timestamp = String(Math.floor(at / 1000));
  const signature = createHmac(
    "sha256",
    Buffer.from(secret.replace(/^whsec_/, ""), "base64"),
  )
    .update(`${id}.${timestamp}.${raw}`)
    .digest("base64");
  return new Headers({
    "webhook-id": id,
    "webhook-timestamp": timestamp,
    "webhook-signature": `v2,abc v1,${signature}`,
  });
};

describe("signed verifiers without a database", () => {
  it("compares in constant time and refuses empty values", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("", "")).toBe(false);
    expect(safeEqual("a", "a".repeat(64))).toBe(false);
  });
  it("checks the Svix signature, its key and its timestamp window", () => {
    const raw = '{"type":"email.received"}';
    const headers = svix(raw);
    expect(verifySvixSignature({ raw, headers }, `whsec_${KEY}`)).toBe(
      headers.get("webhook-id"),
    );
    expect(
      verifySvixSignature({ raw: `${raw} `, headers }, `whsec_${KEY}`),
    ).toBeNull();
    expect(
      verifySvixSignature(
        { raw, headers },
        `whsec_${Buffer.from("other").toString("base64")}`,
      ),
    ).toBeNull();
    const stale = svix(raw, `whsec_${KEY}`, Date.now() - 6 * 60 * 1000);
    expect(
      verifySvixSignature({ raw, headers: stale }, `whsec_${KEY}`),
    ).toBeNull();
    expect(
      verifySvixSignature({ raw, headers: new Headers() }, `whsec_${KEY}`),
    ).toBeNull();
  });
  it("mints reply addresses that only verify for their own workspace and conversation", () => {
    process.env.EMAIL_INBOUND_SIGNING_SECRET = `whsec_${KEY}`;
    process.env.EMAIL_INBOUND_DOMAIN = "in.example.test";
    const conversation = createId("conversation");
    // A workspace as Better Auth creates it: a 32-character mixed-case ID and a lower-case slug.
    const workspace = { id: "Qx7bN2kLmP9vR4tYwZ1cD5fG8hJ3sA6e", slug: "acme" };
    const address = replyAddress(workspace, conversation)!;
    expect(address).toMatch(/^acme\+c[0-9a-z]{38}@in\.example\.test$/);
    expect(address.split("@")[0]!.length).toBeLessThanOrEqual(64);
    expect(
      replyAddressConversation(
        [`Ada <${address.toUpperCase()}>`],
        workspace.id,
      ),
    ).toBe(conversation);
    // Another workspace, another conversation or a changed tag never verifies.
    expect(replyAddressConversation([address], "ws_b")).toBeNull();
    const other = replyAddress(workspace, createId("conversation"))!;
    expect(
      replyAddressConversation(
        [`${address.slice(0, 6)}${other.slice(6, 32)}${address.slice(32)}`],
        workspace.id,
      ),
    ).toBeNull();
    const at = address.indexOf("@");
    const flipped = `${address.slice(0, at - 1)}${address[at - 1] === "0" ? "1" : "0"}${address.slice(at)}`;
    expect(replyAddressConversation([flipped], workspace.id)).toBeNull();
    // A slug past 24 characters (a local part past 64) or not lower-case is never minted.
    expect(
      replyAddress({ id: workspace.id, slug: "w".repeat(25) }, conversation),
    ).toBeNull();
    expect(
      replyAddress({ id: workspace.id, slug: "Acme" }, conversation),
    ).toBeNull();
    // Our own Message-IDs name their message; another host's, or a malformed ID, do not.
    const message = createId("conversation_message");
    expect(outboundMessageId(message)).toBe(`<${message}@in.example.test>`);
    expect(
      ownMessageIds([
        `<${message}@IN.example.test>`,
        `<${message}@evil.test>`,
        "<x@in.example.test>",
        `<conversation_msg_${"z".repeat(26)}@in.example.test>`,
      ]),
    ).toEqual([message]);
  });
  it("signs mail tags so another sender cannot name a workspace", () => {
    process.env.EMAIL_INBOUND_SIGNING_SECRET = `whsec_${KEY}`;
    const log = createId("email_log");
    const tags = mailTags("ws_a", log);
    const map = Object.fromEntries(tags.map((t) => [t.name, t.value]));
    expect(readMailTags(map)).toEqual({ workspaceId: "ws_a", logId: log });
    expect(readMailTags(tags)).toEqual({ workspaceId: "ws_a", logId: log });
    expect(readMailTags({ ...map, kaneo_workspace: "ws_b" })).toBeNull();
    expect(
      readMailTags({ ...map, kaneo_log: createId("email_log") }),
    ).toBeNull();
    expect(readMailTags({ ...map, kaneo_sig: undefined })).toBeNull();
    expect(readMailTags(undefined)).toBeNull();
  });
  it("reads the workspace label of an inbound address", () => {
    const domain = "in.example.test";
    expect(inboundLabel("acme@in.example.test", domain)).toBe("acme");
    expect(inboundLabel("Support <Acme+c1.tag@IN.example.test>", domain)).toBe(
      "acme",
    );
    expect(inboundLabel("acme@other.test", domain)).toBeNull();
    expect(inboundLabel("@in.example.test", domain)).toBeNull();
    expect(inboundLabel("a b@in.example.test", domain)).toBeNull();
  });

  it("verifies Twilio HMAC-SHA1 signatures over requestUrl + sorted form pairs", () => {
    const token = "twilio-test-auth-token";
    const reqUrl = "https://api.example.test/quills-public/signed/voice/twilio";
    // Intentionally unsorted form fields: verifier must sort by key ascending.
    const raw = "To=%2B15550002222&CallSid=CA123&From=%2B15550001111";
    const canonicalPayload = `${reqUrl}CallSidCA123From+15550001111To+15550002222`;
    const validSig = createHmac("sha1", token)
      .update(canonicalPayload)
      .digest("base64");
    expect(verifyTwilioSignature(reqUrl, raw, validSig, token)).toBe(true);
    expect(verifyTwilioSignature(`${reqUrl}?x=1`, raw, validSig, token)).toBe(
      false,
    );
    expect(
      verifyTwilioSignature(reqUrl, `${raw}&Extra=1`, validSig, token),
    ).toBe(false);
    expect(verifyTwilioSignature(reqUrl, raw, validSig, "wrong-token")).toBe(
      false,
    );
    expect(verifyTwilioSignature(reqUrl, raw, "not-valid-b64", token)).toBe(
      false,
    );
    expect(verifyTwilioSignature(reqUrl, raw, validSig, "")).toBe(false);
    const integrationId = createId("integration");
    expect(
      twilioWebhook.locate({
        url: reqUrl,
        raw,
        headers: new Headers(),
        params: { integrationId },
        query: {},
      }),
    ).toMatchObject({ scope: { integration: toUuid(integrationId) } });
    expect(() =>
      twilioWebhook.locate({
        url: reqUrl,
        raw,
        headers: new Headers(),
        params: { integrationId: "not_an_id" },
        query: {},
      }),
    ).toThrow();
  });

  it("restricts twilioVoiceWebhook and twilioSmsWebhook to their respective integration types", async () => {
    const token = "twilio-channel-isolation-token";
    const voiceUrl =
      "https://api.example.test/quills-public/signed/channels/voice/int/twilio";
    const smsUrl =
      "https://api.example.test/quills-public/signed/channels/twilio-sms/int/webhook";
    const raw = "CallSid=CA123&From=%2B15550001111";
    const voiceSig = createHmac("sha1", token)
      .update(`${voiceUrl}CallSidCA123From+15550001111`)
      .digest("base64");
    const smsSig = createHmac("sha1", token)
      .update(`${smsUrl}CallSidCA123From+15550001111`)
      .digest("base64");
    const integrationId = createId("integration");

    // Verify channel-specific locate scopes and distinct verifier names.
    expect(twilioVoiceWebhook.name).toBe("twilio-voice-webhook");
    expect(twilioSmsWebhook.name).toBe("twilio-sms-webhook");
    const voiceLoc = await twilioVoiceWebhook.locate({
      url: voiceUrl,
      raw,
      headers: new Headers(),
      params: { integrationId },
      query: {},
    });
    const smsLoc = await twilioSmsWebhook.locate({
      url: smsUrl,
      raw,
      headers: new Headers(),
      params: { integrationId },
      query: {},
    });
    expect(voiceLoc.scope).toEqual({ integration: toUuid(integrationId) });
    expect(smsLoc.scope).toEqual({ integration: toUuid(integrationId) });

    // Extract bound SQL parameters from Drizzle's where clause to verify strict type isolation.
    const dialect = new PgDialect();
    const makeDbForTypes = (storedType: string, sealedSecrets: string | null) =>
      ({
        select: () => ({
          from: () => ({
            where: (expr: Parameters<PgDialect["sqlToQuery"]>[0]) => {
              const { params } = dialect.sqlToQuery(expr);
              const allowed = params.includes(storedType);
              return Promise.resolve(
                allowed
                  ? [
                      {
                        id: integrationId,
                        type: storedType,
                        config: {},
                        secrets: sealedSecrets,
                      },
                    ]
                  : [],
              );
            },
          }),
        }),
      }) as never;

    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY ??=
      "0123456789abcdef".repeat(4);
    const { sealCredentials } = await import("./integration-config");
    const sealed = sealCredentials({ authToken: token });

    // Voice verifier accepts "voice" integration, rejects "sms" integration.
    await expect(
      twilioVoiceWebhook.verify!(
        makeDbForTypes("voice", sealed),
        {
          url: voiceUrl,
          raw,
          headers: new Headers({ "x-twilio-signature": voiceSig }),
          params: { integrationId },
          query: {},
        },
        voiceLoc,
      ),
    ).resolves.toMatchObject({ integrationId, type: "voice" });

    await expect(
      twilioVoiceWebhook.verify!(
        makeDbForTypes("sms", sealed),
        {
          url: voiceUrl,
          raw,
          headers: new Headers({ "x-twilio-signature": voiceSig }),
          params: { integrationId },
          query: {},
        },
        voiceLoc,
      ),
    ).rejects.toMatchObject({ status: 401 });

    // SMS verifier accepts "sms" integration, rejects "voice" integration.
    await expect(
      twilioSmsWebhook.verify!(
        makeDbForTypes("sms", sealed),
        {
          url: smsUrl,
          raw,
          headers: new Headers({ "x-twilio-signature": smsSig }),
          params: { integrationId },
          query: {},
        },
        smsLoc,
      ),
    ).resolves.toMatchObject({ integrationId, type: "sms" });

    await expect(
      twilioSmsWebhook.verify!(
        makeDbForTypes("voice", sealed),
        {
          url: smsUrl,
          raw,
          headers: new Headers({ "x-twilio-signature": smsSig }),
          params: { integrationId },
          query: {},
        },
        smsLoc,
      ),
    ).rejects.toMatchObject({ status: 401 });
  });

  it("verifies Meta X-Hub-Signature-256 with strict 64-hex format check", () => {
    const secret = "meta-app-secret";
    const raw = '{"object":"whatsapp_business_account","entry":[]}';
    const hex = createHmac("sha256", secret).update(raw).digest("hex");
    expect(verifyMetaSignature(raw, `sha256=${hex}`, secret)).toBe(true);
    expect(
      verifyMetaSignature(raw, `sha256=${hex.toUpperCase()}`, secret),
    ).toBe(true);
    expect(verifyMetaSignature(`${raw} `, `sha256=${hex}`, secret)).toBe(false);
    expect(verifyMetaSignature(raw, hex, secret)).toBe(false);
    expect(verifyMetaSignature(raw, `sha256=${hex.slice(0, 63)}`, secret)).toBe(
      false,
    );
    expect(verifyMetaSignature(raw, `sha256=${"g".repeat(64)}`, secret)).toBe(
      false,
    );
    expect(verifyMetaSignature(raw, `sha256=${hex}`, "other-secret")).toBe(
      false,
    );
    const integrationId = createId("integration");
    expect(
      metaWebhook.locate({
        url: "https://api.example.test/meta",
        raw,
        headers: new Headers(),
        params: { integrationId },
        query: {},
      }),
    ).toMatchObject({ scope: { integration: toUuid(integrationId) } });
  });

  it("verifies Discord Ed25519 signatures within the 5-minute replay window", () => {
    const { publicKey, privateKey } = generateKeyPairSync("ed25519");
    const spkiDer = publicKey.export({ format: "der", type: "spki" });
    const rawPubKeyHex = Buffer.from(spkiDer).subarray(-32).toString("hex");
    expect(rawPubKeyHex).toHaveLength(64);
    const now = Date.now();
    const timestamp = String(Math.floor(now / 1000));
    const raw = '{"type":1}';
    const sigHex = cryptoSign(
      null,
      Buffer.from(`${timestamp}${raw}`, "utf8"),
      privateKey,
    ).toString("hex");
    const headers = new Headers({
      "x-signature-ed25519": sigHex,
      "x-signature-timestamp": timestamp,
    });
    expect(verifyDiscordSignature({ raw, headers }, rawPubKeyHex, now)).toBe(
      true,
    );
    expect(
      verifyDiscordSignature({ raw: `${raw} `, headers }, rawPubKeyHex, now),
    ).toBe(false);
    expect(
      verifyDiscordSignature(
        { raw, headers },
        rawPubKeyHex,
        now + 6 * 60 * 1000,
      ),
    ).toBe(false);
    expect(
      verifyDiscordSignature(
        {
          raw,
          headers: new Headers({
            "x-signature-ed25519": "z".repeat(128),
            "x-signature-timestamp": timestamp,
          }),
        },
        rawPubKeyHex,
        now,
      ),
    ).toBe(false);
    expect(verifyDiscordSignature({ raw, headers }, "ab".repeat(16), now)).toBe(
      false,
    );
    const integrationId = createId("integration");
    expect(
      discordWebhook.locate({
        url: "https://api.example.test/discord",
        raw,
        headers,
        params: { integrationId },
        query: {},
      }),
    ).toMatchObject({ scope: { integration: toUuid(integrationId) } });
    expect(() =>
      discordWebhook.locate({
        url: "https://api.example.test/discord",
        raw,
        headers: new Headers({
          "x-signature-ed25519": sigHex,
          "x-signature-timestamp": "1000",
        }),
        params: { integrationId },
        query: {},
      }),
    ).toThrow();
  });

  it("accepts formBody and raw XML on signed POST routes and rejects invalid combinations", () => {
    const [route] = buildQuillsRoute({
      audience: "signed",
      method: "post",
      path: "/voice/{integrationId}/inbound",
      operationId: "testTwilioVoiceInbound",
      summary: "Twilio voice webhook",
      action: "update",
      verifier: twilioWebhook,
      formBody: true,
      raw: "application/xml",
      params: z.object({ integrationId: z.string() }),
      body: z.object({ CallSid: z.string() }),
      response: z.string(),
      responseDescription: "TwiML response",
      replay: "<Response/>",
      event: { none: "test" },
      handler: async () => "<Response><Say>Hi</Say></Response>",
    });
    expect(route.path).toBe("/signed/voice/{integrationId}/inbound");
    expect(() =>
      buildQuillsRoute({
        audience: "public",
        method: "post",
        path: "/bad-form",
        operationId: "testBadFormBody",
        summary: "Invalid formBody",
        action: "update",
        formBody: true,
        body: z.object({ a: z.string() }),
        response: z.object({ ok: z.boolean() }),
        responseDescription: "OK",
        event: { none: "test" },
        handler: async () => ({ ok: true }),
      }),
    ).toThrow(/formBody/);
    expect(() =>
      buildQuillsRoute({
        audience: "signed",
        method: "get",
        path: "/bad-signed-xml",
        operationId: "testBadSignedXml",
        summary: "Invalid signed GET XML",
        action: "read",
        verifier: twilioWebhook,
        raw: "application/xml",
        response: z.string(),
        responseDescription: "XML",
        replay: "<ok/>",
        event: { none: "test" },
        handler: async () => "<ok/>",
      }),
    ).toThrow(/raw response/);
  });
});

describe.skipIf(!url)("signed audience with PostgreSQL", () => {
  const app = contractApp(apiRouter(), publicRouter);
  beforeAll(async () => {
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY ||=
      "quills-contract-test-key";
    process.env.EMAIL_INBOUND_SIGNING_SECRET = `whsec_${KEY}`;
    process.env.EMAIL_INBOUND_DOMAIN = "in.example.test";
    process.env.EMAIL_RESEND_API_KEY = "re_contract";
    pool = new Pool({ connectionString: url, max: 5 });
    await startContract(pool, url!);
  }, 120000);
  afterAll(() => stopContract());

  it("resolves an integration's workspace for the application credential only", async () => {
    const env = contractEnv();
    const [row] = await env.scoped(env.a, (db, actor) =>
      db
        .insert(integrations)
        .values({
          integrationType: "github",
          status: "active",
          connectedByPrincipalId: actor.principalId,
          connectedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ id: integrations.id }),
    );
    const id = toUuid(row!.id);
    const resolved = await pool.query(
      "SELECT quills.integration_workspace($1::uuid) AS w",
      [id],
    );
    expect(resolved.rows[0].w).toBe(env.a);
    const unknown = await pool.query(
      "SELECT quills.integration_workspace($1::uuid) AS w",
      [randomUUID()],
    );
    expect(unknown.rows[0].w).toBeNull();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE quills_runtime");
      await expect(
        client.query("SELECT quills.integration_workspace($1::uuid)", [id]),
      ).rejects.toThrow(/permission denied/);
    } finally {
      await client.query("ROLLBACK");
      client.release();
    }
    // The scoped transaction sees only that workspace's rows.
    const seen = await withQuillsSigned(
      { integration: id },
      async (db, ws) => ({
        ws: ws.id,
        rows: await db.select({ id: integrations.id }).from(integrations),
      }),
    );
    expect(seen.ws).toBe(env.a);
    expect(seen.rows.map((r) => r.id)).toContain(row!.id);
    await expect(
      withQuillsSigned({ integration: randomUUID() }, async () => null),
    ).rejects.toBeInstanceOf(QuillsWorkspaceUnavailable);
  });

  const mail = (
    to: string,
    from: string,
    messageId: string,
    inReplyTo?: string,
  ) => {
    const raw = JSON.stringify({
      type: "email.received",
      data: {
        from,
        to: [`${to}@in.example.test`],
        subject: "Help",
        text: `Hello ${messageId}`,
        headers: {
          "message-id": messageId,
          ...(inReplyTo && { "in-reply-to": inReplyTo }),
        },
      },
    });
    return app.request("/quills-public/signed/chat/email/inbound", {
      method: "POST",
      headers: svix(raw),
      body: raw,
    });
  };
  const messagesOf = async (messageId: string) =>
    (
      await pool.query(
        `SELECT m.conversation_id FROM quills.conversation_messages m WHERE m.workspace_id=$1 AND m.metadata->>'emailMessageId'=$2`,
        [contractEnv().a, messageId],
      )
    ).rows.map((r) => r.conversation_id as string);

  it("drops blocked subdomains before opening a thread and logs only in the receiving workspace", async () => {
    const env = contractEnv();
    const address = `mail-${randomUUID()}@nest.blocked.test`;
    const msg = `<${randomUUID()}@blocked.test>`;
    const old = (
      await pool.query(
        "select spam_filter_config from quills.settings where workspace_id=$1",
        [env.a],
      )
    ).rows[0].spam_filter_config;
    const store = (config: string | null) =>
      pool.query(
        "update quills.settings set spam_filter_config=$2 where workspace_id=$1",
        [env.a, config],
      );
    try {
      await store(JSON.stringify({ blockedDomains: ["Blocked.TEST"] }));
      expect(await (await mail(env.a, address, msg)).json()).toMatchObject({
        status: "blocked",
      });
      expect(await messagesOf(msg)).toEqual([]);
      expect(
        (
          await pool.query(
            "select workspace_id,status,conversation_id from quills.email_log where address=$1",
            [address],
          )
        ).rows,
      ).toEqual([
        { workspace_id: env.a, status: "blocked", conversation_id: null },
      ]);
      expect(
        await (
          await mail(
            env.a,
            "lookalike@notblocked.test",
            `<${randomUUID()}@notblocked.test>`,
          )
        ).json(),
      ).toMatchObject({ status: "received" });
    } finally {
      await store(old);
    }
    expect(await (await mail(env.a, address, msg)).json()).toMatchObject({
      status: "received",
    });
  });

  it("appends a reply from the same sender and refuses one from another sender", async () => {
    const env = contractEnv();
    const sender = `ada-${randomUUID()}@customer.test`;
    const first = `<${randomUUID()}@customer.test>`;
    expect(
      await (await mail(env.a, `Ada <${sender}>`, first)).json(),
    ).toMatchObject({
      status: "received",
    });
    const reply = `<${randomUUID()}@customer.test>`;
    expect(
      await (await mail(env.a, sender, reply, first)).json(),
    ).toMatchObject({
      status: "received",
    });
    const [conversation] = await messagesOf(first);
    expect(await messagesOf(reply)).toEqual([conversation]);
    const spoof = `<${randomUUID()}@customer.test>`;
    expect(
      await (await mail(env.a, "mallory@evil.test", spoof, first)).json(),
    ).toEqual({ status: "from_mismatch", messageId: null });
    expect(await messagesOf(spoof)).toEqual([]);
    // The same Message-ID in a new delivery changes nothing.
    expect(await (await mail(env.a, sender, reply, first)).json()).toEqual({
      status: "duplicate",
      messageId: null,
    });
  });
  it("turns a subscriber's reply to a post notification into their comment, and nobody else's", async () => {
    const env = contractEnv();
    const postId = await post(env, env.a);
    const visitor = await env.widgetVisitor(env.a);
    const [{ email }] = (
      await pool.query(
        "SELECT c.email FROM quills.principal p JOIN quills.customer_identity c ON c.id = p.user_id WHERE p.id = $1",
        [toUuid(visitor.principalId)],
      )
    ).rows;
    await pool.query(
      "INSERT INTO quills.post_subscriptions (id, workspace_id, post_id, principal_id, reason) VALUES (gen_random_uuid(), $1, $2, $3, 'manual')",
      [env.a, toUuid(postId), toUuid(visitor.principalId)],
    );
    const [{ slug }] = (
      await pool.query(
        "SELECT slug FROM quills.settings WHERE workspace_id = $1",
        [env.a],
      )
    ).rows;
    const address = postReplyAddress({ id: env.a, slug }, postId)!;
    expect(address).toMatch(/\+p[0-9a-z]{38}@in\.example\.test$/);
    const reply = (from: string, messageId: string) => {
      const raw = JSON.stringify({
        type: "email.received",
        data: {
          from,
          to: [address],
          subject: "Re: New comment",
          text: `Yes please, we need this.\n\nOn Mon, Team wrote:\n> New comment on "Contract"`,
          headers: { "message-id": messageId },
        },
      });
      return app.request("/quills-public/signed/chat/email/inbound", {
        method: "POST",
        headers: svix(raw),
        body: raw,
      });
    };
    const first = `<${randomUUID()}@customer.test>`;
    const stored = (await (await reply(email, first)).json()) as {
      status: string;
      commentId: string;
    };
    expect(stored.status).toBe("received");
    const comments = await pool.query(
      "SELECT principal_id, content FROM quills.post_comments WHERE post_id = $1",
      [toUuid(postId)],
    );
    expect(comments.rows).toEqual([
      {
        principal_id: toUuid(visitor.principalId),
        content: "Yes please, we need this.",
      },
    ]);
    expect(
      (
        await (
          await reply("mallory@evil.test", `<${randomUUID()}@evil.test>`)
        ).json()
      ).status,
    ).toBe("from_mismatch");
    expect((await (await reply(email, first)).json()).status).toBe("duplicate");
  });

  it("stores only the trusted receiver's SPF, DKIM and DMARC results", async () => {
    const env = contractEnv();
    const send = async (headers: unknown) => {
      const messageId = `<${randomUUID()}@customer.test>`;
      const raw = JSON.stringify({
        type: "email.received",
        data: {
          from: `ada-${randomUUID()}@customer.test`,
          to: [`${env.a}@in.example.test`],
          subject: "Help",
          text: "Hello",
          headers: [
            { name: "Message-ID", value: messageId },
            ...(headers as []),
          ],
        },
      });
      const res = await app.request(
        "/quills-public/signed/chat/email/inbound",
        {
          method: "POST",
          headers: svix(raw),
          body: raw,
        },
      );
      expect(await res.json()).toMatchObject({ status: "received" });
      const { rows } = await pool.query(
        "SELECT metadata->'emailAuth' AS auth FROM quills.conversation_messages WHERE workspace_id=$1 AND metadata->>'emailMessageId'=$2",
        [env.a, messageId],
      );
      return rows[0]?.auth ?? null;
    };
    const results = [
      // The sender's own header comes below the receiver's and never counts.
      {
        name: "Authentication-Results",
        value: "mx.receiver.test; spf=fail; dkim=pass; dmarc=fail",
      },
      {
        name: "Authentication-Results",
        value: "mx.receiver.test; spf=pass; dkim=pass; dmarc=pass",
      },
    ];
    const trusted = process.env.EMAIL_INBOUND_AUTHSERV_ID;
    try {
      delete process.env.EMAIL_INBOUND_AUTHSERV_ID;
      expect(await send(results)).toBeNull();
      process.env.EMAIL_INBOUND_AUTHSERV_ID = "mx.receiver.test";
      expect(await send(results)).toEqual({
        spf: "fail",
        dkim: "pass",
        dmarc: "fail",
      });
      expect(
        await send([
          {
            name: "Authentication-Results",
            value: "attacker.test; spf=pass; dkim=pass; dmarc=pass",
          },
        ]),
      ).toBeNull();
    } finally {
      if (trusted === undefined) delete process.env.EMAIL_INBOUND_AUTHSERV_ID;
      else process.env.EMAIL_INBOUND_AUTHSERV_ID = trusted;
    }
  });

  it("records a bounce on the mail's own log row, once, and never for unsigned tags", async () => {
    const env = contractEnv();
    const [row] = await env.scoped(env.a, (db) =>
      db
        .insert(emailLog)
        .values({
          direction: "outbound",
          emailType: "ConversationReplyEmail",
          address: "ada@customer.test",
          status: "sent",
        })
        .returning({ id: emailLog.id }),
    );
    const tags = Object.fromEntries(
      mailTags(env.a, row!.id).map((t) => [t.name, t.value]),
    );
    const deliver = (type: string, data: Record<string, unknown>) => {
      const raw = JSON.stringify({ type, data });
      return app.request("/quills-public/signed/chat/email/events", {
        method: "POST",
        headers: svix(raw),
        body: raw,
      });
    };
    const status = async () =>
      (
        await env.scoped(env.a, (db) =>
          db
            .select({ status: emailLog.status })
            .from(emailLog)
            .where(eq(emailLog.id, row!.id)),
        )
      )[0]!.status;
    expect(await (await deliver("email.delivered", { tags })).json()).toEqual({
      status: "ignored",
    });
    expect(await status()).toBe("sent");
    expect(await (await deliver("email.bounced", { tags })).json()).toEqual({
      status: "recorded",
    });
    expect(await status()).toBe("bounced");
    // Tags that this instance did not sign name no workspace.
    expect(
      (
        await deliver("email.complained", {
          tags: { ...tags, kaneo_sig: "0".repeat(32) },
        })
      ).status,
    ).toBe(404);
    expect((await deliver("email.complained", {})).status).toBe(404);
    expect(await status()).toBe("bounced");
  });
  it("answers 404 for an address no workspace owns, and while unconfigured", async () => {
    expect((await mail("nobody-here", "a@b.test", "<x@b.test>")).status).toBe(
      404,
    );
    const secret = process.env.EMAIL_INBOUND_SIGNING_SECRET;
    delete process.env.EMAIL_INBOUND_SIGNING_SECRET;
    try {
      expect(
        (await mail(contractEnv().a, "a@b.test", "<y@b.test>")).status,
      ).toBe(404);
    } finally {
      process.env.EMAIL_INBOUND_SIGNING_SECRET = secret;
    }
  });
  it("applies a status webhook once and ignores an older event that arrives later", async () => {
    const env = contractEnv();
    const secret = `whsec-${randomUUID()}`;
    const { open, closed } = await env.scoped(env.a, async (db) => {
      const rows = await db
        .select({ id: postStatuses.id })
        .from(postStatuses)
        .limit(2);
      return { open: rows[0]!.id, closed: rows[1]!.id };
    });
    const integrationId = await oauthConnection(env, env.a, {
      webhookSecret: secret,
      config: {
        statusMappings: { Closed: closed, Open: open },
        statusSync: { target: "acme:app", hookId: "1", state: "active" },
      },
    });
    const postId = await post(env, env.a);
    await env.scoped(env.a, (db) =>
      db.insert(postExternalLinks).values({
        postId,
        integrationId,
        integrationType: "github",
        externalId: "acme/app#41",
      }),
    );
    const send = (action: string, at: Date) => {
      const raw = JSON.stringify({
        action,
        issue: { number: 41, updated_at: at.toISOString() },
        repository: { full_name: "acme/app" },
      });
      return app.request(
        `/quills-public/signed/integrations/github/${integrationId}/webhook`,
        {
          method: "POST",
          headers: {
            "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`,
          },
          body: raw,
        },
      );
    };
    const statusOf = async () =>
      (
        await env.scoped(env.a, (db) =>
          db
            .select({ statusId: posts.statusId })
            .from(posts)
            .where(eq(posts.id, postId)),
        )
      )[0]!.statusId;
    expect(await (await send("closed", new Date())).json()).toMatchObject({
      applied: 1,
    });
    expect(await statusOf()).toBe(closed);
    // A reopen signed earlier than the close, delivered after it: no change.
    expect(
      await (await send("reopened", new Date(Date.now() - 60_000))).json(),
    ).toMatchObject({ applied: 0 });
    expect(await statusOf()).toBe(closed);
    // An event older than the receipt window: no change either.
    expect(
      await (
        await send("reopened", new Date(Date.now() - 40 * 86_400_000))
      ).json(),
    ).toMatchObject({ applied: 0 });
    expect(await statusOf()).toBe(closed);
  });

  it("re-checks the OAuth caller's role: members without the action, removed members and archived workspaces are refused", async () => {
    const env = contractEnv();
    const user = (role: string) => env.owner.replace(/_owner$/, `_${role}`);
    const holds = (userId: string) =>
      memberHoldsQuillsAction(env.a, userId, "manage_settings");
    expect(await holds(env.owner)).toBe(true);
    // Instance administrators keep Kaneo's override without membership.
    expect(await holds(user("admin"))).toBe(true);
    expect(await holds(user("limited"))).toBe(false);
    expect(await holds(user("removed"))).toBe(false);
    expect(await holds(env.customerA)).toBe(false);
    await pool.query(
      "UPDATE public.workspace SET archived_at=now() WHERE id=$1",
      [env.a],
    );
    try {
      expect(await holds(env.owner)).toBe(false);
    } finally {
      await pool.query(
        "UPDATE public.workspace SET archived_at=NULL WHERE id=$1",
        [env.a],
      );
    }
    // The route answers 403 for a valid state of a member who lost the action.
    const state = mintOAuthState({
      workspaceId: env.a,
      userId: user("limited"),
      type: "github",
    });
    const res = await app.request(
      `/quills-public/signed/oauth/github/callback?state=${encodeURIComponent(state)}&code=c`,
      { headers: { "x-test-user": user("limited") } },
    );
    expect(res.status).toBe(403);
  });

  it("marks a portal account as a member only for a workspace that it belongs to", async () => {
    const env = contractEnv();
    expect((await portalAccount(env.a, env.owner))?.member).toBe(true);
    expect((await portalAccount(env.b, env.owner))?.member).toBe(false);
    expect((await portalAccount(env.a, env.customerA))?.member).toBe(false);
  });

  it("verifies a GitLab token, applies a close, and refuses deliveries once status sync is off", async () => {
    const env = contractEnv();
    const secret = `glsecret-${randomUUID()}`;
    const [closed] = await env.scoped(env.a, (db) =>
      db.select({ id: postStatuses.id }).from(postStatuses).limit(1),
    );
    const [row] = await env.scoped(env.a, async (db, actor) => {
      await db
        .delete(integrations)
        .where(eq(integrations.integrationType, "gitlab"));
      return db
        .insert(integrations)
        .values({
          integrationType: "gitlab",
          status: "active",
          secrets: encryptSecret(
            JSON.stringify({ accessToken: "t", webhookSecret: secret }),
          )!,
          config: {
            statusMappings: { closed: closed!.id },
            statusSync: { target: "12", hookId: "1", state: "active" },
          },
          connectedByPrincipalId: actor.principalId,
          connectedAt: new Date(),
        })
        .returning({ id: integrations.id });
    });
    const postId = await post(env, env.a);
    await env.scoped(env.a, (db) =>
      db.insert(postExternalLinks).values({
        postId,
        integrationId: row!.id,
        integrationType: "gitlab",
        externalId: "12#5",
      }),
    );
    const send = (token: string, action = "close") =>
      app.request(
        `/quills-public/signed/integrations/gitlab/${row!.id}/webhook`,
        {
          method: "POST",
          headers: { "x-gitlab-token": token },
          body: JSON.stringify({
            object_kind: "issue",
            object_attributes: {
              iid: 5,
              action,
              updated_at: new Date().toISOString(),
            },
            project: { id: 12 },
            repository: { name: "app", url: "https://gitlab.com/acme/app" },
          }),
        },
      );
    expect((await send("wrong")).status).toBe(401);
    expect(await (await send(secret)).json()).toMatchObject({ applied: 1 });
    // Status sync off: the stale secret no longer verifies.
    await env.scoped(env.a, (db) =>
      db
        .update(integrations)
        .set({ config: {} })
        .where(eq(integrations.id, row!.id)),
    );
    expect((await send(secret, "reopen")).status).toBe(401);
  });

  it("fetches the body from Resend when the event carries none", async () => {
    const env = contractEnv();
    const messageId = `<${randomUUID()}@customer.test>`;
    const raw = JSON.stringify({
      type: "email.received",
      data: {
        email_id: "em_contract",
        from: `grace-${randomUUID()}@customer.test`,
        to: [`${env.a}@in.example.test`],
        headers: { "message-id": messageId },
      },
    });
    const res = await app.request("/quills-public/signed/chat/email/inbound", {
      method: "POST",
      headers: svix(raw),
      body: raw,
    });
    expect(await res.json()).toMatchObject({ status: "received" });
    const { rows } = await pool.query(
      "SELECT content FROM quills.conversation_messages WHERE workspace_id=$1 AND metadata->>'emailMessageId'=$2",
      [env.a, messageId],
    );
    expect(rows.map((r) => r.content)).toEqual(["Body from Resend"]);
  });

  it("keeps a refreshed GitLab token when the provider call after the refresh fails", async () => {
    const env = contractEnv();
    const teammateApp = contractApp(quillsRouter, publicRouter);
    const [row] = await env.scoped(env.a, async (db, actor) => {
      await db
        .delete(integrations)
        .where(eq(integrations.integrationType, "gitlab"));
      await db
        .delete(integrationPlatformCredentials)
        .where(eq(integrationPlatformCredentials.integrationType, "gitlab"));
      await db.insert(integrationPlatformCredentials).values({
        integrationType: "gitlab",
        secrets: encryptSecret(
          JSON.stringify({ clientId: "c", clientSecret: "s" }),
        )!,
      });
      return db
        .insert(integrations)
        .values({
          integrationType: "gitlab",
          status: "active",
          secrets: encryptSecret(
            JSON.stringify({
              accessToken: "expired",
              refreshToken: "glrt_old",
              expiresAt: new Date(Date.now() - 1000).toISOString(),
              webhookSecret: "kept",
            }),
          )!,
          config: {},
          connectedByPrincipalId: actor.principalId,
          connectedAt: new Date(),
        })
        .returning({ id: integrations.id });
    });
    providerOverrides.set("GET /gitlab.com/api/v4/projects", { status: 500 });
    try {
      const res = await teammateApp.request(
        `/quills/${env.a}/integrations/${row!.id}/destinations`,
        { headers: { "x-test-user": env.owner } },
      );
      expect(res.status).toBe(502);
    } finally {
      providerOverrides.clear();
    }
    const [stored] = await env.scoped(env.a, (db) =>
      db
        .select({ secrets: integrations.secrets })
        .from(integrations)
        .where(eq(integrations.id, row!.id)),
    );
    expect(JSON.parse(decryptSecret(stored!.secrets)!)).toMatchObject({
      accessToken: "glpat_contract_token",
      refreshToken: "glrt_contract_token",
      webhookSecret: "kept",
    });
  });
});
