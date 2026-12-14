import { createHmac, generateKeyPairSync, sign } from "node:crypto";
import {
  normalizeDiscordInteractionPayload,
  normalizeMetaWebhookPayload,
  normalizeTwilioSmsPayload,
} from "@quills/ai/channels";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { integrations } from "../../database/quills/schema/integrations";
import * as kaneo from "../../database/schema";
import type { BaseVariables } from "../../openapi";
import { openCredentials } from "../framework/integration-config";
import { harness } from "../jobs/handlers/harness.fixture";
import { socialChannelsRouter, socialPublicRouter } from "./social";
import { buildChannelView } from "./social-ingest";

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
vi.mock("../../ws", () => ({ broadcastToUserAndWait: vi.fn(async () => {}) }));

function signMeta(raw: string, appSecret: string): string {
  return `sha256=${createHmac("sha256", appSecret).update(raw).digest("hex")}`;
}

function signTwilio(url: string, raw: string, authToken: string): string {
  const entries = [...new URLSearchParams(raw).entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  let payload = url;
  for (const [k, v] of entries) payload += k + v;
  return createHmac("sha1", authToken).update(payload).digest("base64");
}

describe("social & messaging channel normalizers", () => {
  it("reports disconnected integrations (status=disabled) as not configured", () => {
    const updatedAt = new Date("2026-01-01T00:00:00Z");
    const disabled = buildChannelView(
      "whatsapp",
      {
        id: "int_1",
        status: "disabled",
        config: { enabled: false, phoneNumber: "+14155550199" },
        secrets: null,
        updatedAt,
      },
      undefined,
    );
    expect(disabled).toEqual({
      accountId: null,
      channel: "whatsapp",
      configured: false,
      enabled: false,
      externalAccountId: null,
      phoneNumber: null,
      pageId: null,
      guildId: null,
      webhookUrl: null,
      hasCredentials: false,
      updatedAt: null,
    });

    const paused = buildChannelView(
      "whatsapp",
      {
        id: "int_1",
        status: "paused",
        config: { enabled: false, phoneNumber: "+14155550199" },
        secrets: null,
        updatedAt,
      },
      undefined,
    );
    expect(paused.configured).toBe(true);
    expect(paused.enabled).toBe(false);
    expect(paused.phoneNumber).toBe("+14155550199");
    expect(paused.webhookUrl).toBe(
      "/quills-public/signed/channels/meta/int_1/webhook",
    );
  });

  it("normalizes Meta WhatsApp, Instagram, and Facebook Messenger payloads", () => {
    const wa = normalizeMetaWebhookPayload("whatsapp", {
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ wa_id: "14155550123", profile: { name: "Sam" } }],
                messages: [
                  {
                    id: "wamid.1",
                    from: "14155550123",
                    timestamp: "1730000000",
                    text: { body: "Hi from WhatsApp" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(wa).toHaveLength(1);
    expect(wa[0]).toMatchObject({
      provider: "whatsapp",
      externalMessageId: "wamid.1",
      senderName: "Sam",
      body: "Hi from WhatsApp",
    });

    const ig = normalizeMetaWebhookPayload("instagram", {
      entry: [
        {
          messaging: [
            {
              sender: { id: "ig_user_1" },
              timestamp: 1730000000000,
              message: { mid: "ig_mid_1", text: "DM question" },
            },
            {
              sender: { id: "ig_page" },
              timestamp: 1730000001000,
              message: {
                mid: "ig_echo_1",
                text: "Echo ignored",
                is_echo: true,
              },
            },
          ],
        },
      ],
    });
    expect(ig).toHaveLength(1);
    expect(ig[0]?.externalMessageId).toBe("ig_mid_1");
  });

  it("normalizes Twilio SMS and Discord PING vs command turns", () => {
    const sms = normalizeTwilioSmsPayload({
      MessageSid: "SM123456",
      From: "+14155550123",
      To: "+14155550199",
      Body: "Order status?",
    });
    expect(sms).toMatchObject({
      provider: "sms",
      externalMessageId: "SM123456",
      body: "Order status?",
    });

    expect(normalizeDiscordInteractionPayload({ type: 1 })).toEqual({
      kind: "ping",
    });
    const turn = normalizeDiscordInteractionPayload({
      type: 2,
      id: "inter_1",
      channel_id: "chan_1",
      member: { user: { id: "user_1", username: "pat" } },
      data: { name: "ask", options: [{ name: "q", value: "How to export?" }] },
    });
    expect(turn).toMatchObject({
      kind: "turn",
      externalMessageId: "inter_1",
      channelId: "chan_1",
      content: "How to export?",
    });
  });
});

const dbUrl = process.env.QUILLS_TEST_DATABASE_URL;
const h = harness("social");
const app = new Hono<{ Variables: BaseVariables & { workspaceId: string } }>();
app.use("*", async (c, next) => {
  const userId = c.req.header("x-user");
  if (userId) c.set("userId", userId);
  c.set("user", null);
  await next();
});
app.route("/quills", socialChannelsRouter);
app.route("/quills-public", socialPublicRouter);
app.onError((error, c) =>
  error instanceof HTTPException
    ? c.json({ message: error.message }, error.status)
    : c.json({ message: "Internal error" }, 500),
);

describe.skipIf(!dbUrl)("social & messaging channel routes", () => {
  const metaSecret = "meta-app-secret-001";
  const metaToken = "meta-access-token-001";
  const twilioToken = "twilio-sms-auth-token-001";
  const discordBot = "discord-bot-token-001";
  const discordKeys = generateKeyPairSync("ed25519");
  const discordPubHex = Buffer.from(
    discordKeys.publicKey.export({ format: "der", type: "spki" }),
  )
    .subarray(-32)
    .toString("hex");

  let whatsappIntId = "";
  let smsIntId = "";
  let discordIntId = "";

  beforeAll(async () => {
    process.env.NOTIFICATION_SECRET_ENCRYPTION_KEY ??=
      "0123456789abcdef".repeat(4);
    pool = new Pool({ connectionString: dbUrl, max: 6 });
    await h.start(pool, dbUrl!);
  }, 120_000);

  afterAll(async () => {
    await h.stop();
    await pool?.end();
  });

  it("seals provider secrets in integrations.secrets, keeps channel_accounts secret-free, and lists all 5 channels", async () => {
    const waPut = await app.request(
      `/quills/${h.a}/channels/messaging/whatsapp`,
      {
        method: "PUT",
        headers: { "x-user": h.owner, "content-type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          externalAccountId: "1029384756",
          phoneNumber: "+14155550199",
          accessToken: metaToken,
          appSecret: metaSecret,
        }),
      },
    );
    expect(waPut.status).toBe(200);
    const waBody = (await waPut.json()) as {
      webhookUrl: string;
      hasCredentials: boolean;
    };
    expect(waBody.hasCredentials).toBe(true);
    expect(JSON.stringify(waBody)).not.toContain(metaSecret);
    expect(JSON.stringify(waBody)).not.toContain(metaToken);
    whatsappIntId = waBody.webhookUrl.split("/")[5]!;

    const smsPut = await app.request(`/quills/${h.a}/channels/messaging/sms`, {
      method: "PUT",
      headers: { "x-user": h.owner, "content-type": "application/json" },
      body: JSON.stringify({
        enabled: true,
        externalAccountId: "AC00000000000000000000000000000000",
        phoneNumber: "+14155550198",
        authToken: twilioToken,
      }),
    });
    expect(smsPut.status).toBe(200);
    smsIntId = (
      (await smsPut.json()) as { webhookUrl: string }
    ).webhookUrl.split("/")[5]!;

    const discordPut = await app.request(
      `/quills/${h.a}/channels/messaging/discord`,
      {
        method: "PUT",
        headers: { "x-user": h.owner, "content-type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          guildId: "123456789012345678",
          botToken: discordBot,
          publicKey: discordPubHex,
        }),
      },
    );
    expect(discordPut.status).toBe(200);
    discordIntId = (
      (await discordPut.json()) as { webhookUrl: string }
    ).webhookUrl.split("/")[5]!;

    const listRes = await app.request(`/quills/${h.a}/channels/messaging`, {
      headers: { "x-user": h.owner },
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      items: Array<{ channel: string }>;
    };
    expect(listBody.items.map((i) => i.channel)).toEqual([
      "whatsapp",
      "instagram",
      "facebook_messenger",
      "discord",
      "sms",
    ]);
    expect(JSON.stringify(listBody)).not.toContain(metaSecret);
    expect(JSON.stringify(listBody)).not.toContain(twilioToken);
    expect(JSON.stringify(listBody)).not.toContain(discordBot);

    await h.system(h.a, async (db) => {
      const [intRow] = await db
        .select()
        .from(integrations)
        .where(eq(integrations.id, whatsappIntId as never));
      expect(openCredentials(intRow!.secrets)?.appSecret).toBe(metaSecret);
      const [acct] = await db
        .select()
        .from(channelAccounts)
        .where(eq(channelAccounts.channel, "whatsapp"));
      expect(acct?.config).toEqual({ integrationId: whatsappIntId });
    });
  });

  it("ingests signed Meta, Twilio SMS, and Discord PING + turn webhooks with deduplication", async () => {
    // Meta WhatsApp signed webhook + replay dedupe
    const metaPayload = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [
                  { wa_id: "14155550123", profile: { name: "Jordan" } },
                ],
                messages: [
                  {
                    id: "wamid.dedupe_test_1",
                    from: "14155550123",
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    text: { body: "Hello from WhatsApp" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    const metaUrl = `http://localhost/quills-public/signed/channels/meta/${whatsappIntId}/webhook`;
    const meta1 = await app.request(metaUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": signMeta(metaPayload, metaSecret),
      },
      body: metaPayload,
    });
    expect(meta1.status).toBe(200);
    expect(await meta1.json()).toEqual({
      received: true,
      ingested: 1,
      messageIds: [expect.stringMatching(/^conversation_msg_/)],
    });

    // Replay returns 200 with 0 newly ingested messages.
    const metaReplay = await app.request(metaUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": signMeta(metaPayload, metaSecret),
      },
      body: metaPayload,
    });
    expect(metaReplay.status).toBe(200);
    expect(await metaReplay.json()).toEqual({
      received: true,
      ingested: 0,
      messageIds: [],
    });

    // Twilio SMS webhook
    const smsUrl = `http://localhost/quills-public/signed/channels/twilio-sms/${smsIntId}/webhook`;
    const smsRaw = new URLSearchParams({
      MessageSid: "SM_TEST_001",
      From: "+14155550155",
      To: "+14155550198",
      Body: "Hello via SMS",
    }).toString();
    const smsRes = await app.request(smsUrl, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "x-twilio-signature": signTwilio(smsUrl, smsRaw, twilioToken),
      },
      body: smsRaw,
    });
    expect(smsRes.status).toBe(200);
    expect(await smsRes.json()).toEqual({
      received: true,
      ingested: 1,
      messageIds: [expect.stringMatching(/^conversation_msg_/)],
    });

    // Discord PING (type 1 -> { type: 1 })
    const discordUrl = `http://localhost/quills-public/signed/channels/discord/${discordIntId}/interactions`;
    const pingRaw = JSON.stringify({ type: 1 });
    const ts = String(Math.floor(Date.now() / 1000));
    const pingSig = sign(
      null,
      Buffer.from(`${ts}${pingRaw}`, "utf8"),
      discordKeys.privateKey,
    ).toString("hex");
    const pingRes = await app.request(discordUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-signature-timestamp": ts,
        "x-signature-ed25519": pingSig,
      },
      body: pingRaw,
    });
    expect(pingRes.status).toBe(200);
    expect(await pingRes.json()).toEqual({ type: 1 });

    // Discord command turn
    const turnRaw = JSON.stringify({
      type: 2,
      id: "discord_inter_001",
      channel_id: "987654321098765432",
      member: { user: { id: "111222333444", username: "casey" } },
      data: {
        name: "help",
        options: [{ name: "topic", value: "Billing issue" }],
      },
    });
    const turnSig = sign(
      null,
      Buffer.from(`${ts}${turnRaw}`, "utf8"),
      discordKeys.privateKey,
    ).toString("hex");
    const turnRes = await app.request(discordUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-signature-timestamp": ts,
        "x-signature-ed25519": turnSig,
      },
      body: turnRaw,
    });
    expect(turnRes.status).toBe(200);
    expect((await turnRes.json()) as { type: number }).toMatchObject({
      type: 4,
    });

    // Verify all 3 messages landed in conversation_messages
    await h.system(h.a, async (db) => {
      const msgs = await db.select().from(conversationMessages);
      expect(
        msgs.some((m) => m.externalMessageId === "wamid.dedupe_test_1"),
      ).toBe(true);
      expect(msgs.some((m) => m.externalMessageId === "SM_TEST_001")).toBe(
        true,
      );
      expect(
        msgs.some((m) => m.externalMessageId === "discord_inter_001"),
      ).toBe(true);
    });

    // Disconnect deletes secrets & disables channel account
    const delRes = await app.request(`/quills/${h.a}/channels/messaging/sms`, {
      method: "DELETE",
      headers: { "x-user": h.owner },
    });
    expect(delRes.status).toBe(200);
    await h.system(h.a, async (db) => {
      const [intRow] = await db
        .select({ secrets: integrations.secrets, status: integrations.status })
        .from(integrations)
        .where(eq(integrations.id, smsIntId as never));
      expect(intRow?.secrets).toBeNull();
      expect(intRow?.status).toBe("disabled");
    });
  });
});
