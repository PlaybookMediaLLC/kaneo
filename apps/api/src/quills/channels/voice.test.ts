import { createHmac } from "node:crypto";
import {
  buildTwimlGatherXml,
  normalizeTwilioVoicePayload,
} from "@quills/ai/channels";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { assistantSnippets } from "../../database/quills/schema/assistant";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { integrations } from "../../database/quills/schema/integrations";
import * as kaneo from "../../database/schema";
import type { BaseVariables } from "../../openapi";
import { openCredentials } from "../framework/integration-config";
import { registry } from "../framework/registry";
import { twilioVoiceWebhook } from "../framework/signed";
import { harness } from "../jobs/handlers/harness.fixture";
import { voicePublicRouter, voiceRouter } from "./voice";
import {
  mapTwilioCallStatus,
  mintVoiceWebrtcToken,
  verifyVoiceWebrtcToken,
} from "./voice-turn";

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

function signTwilio(url: string, raw: string, authToken: string): string {
  const entries = [...new URLSearchParams(raw).entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  let payload = url;
  for (const [k, v] of entries) payload += k + v;
  return createHmac("sha1", authToken).update(payload).digest("base64");
}

describe("voice AI channel unit helpers", () => {
  it("mints and verifies ephemeral WebRTC tokens using canonical runtime secret", () => {
    const now = Date.now();
    const minted = mintVoiceWebrtcToken({
      workspaceId: "ws_voice_1",
      principalId: "principal_01h455vb4pex5vsknk084sn02q",
      roomName: "voice_room_alpha",
      ttlSeconds: 300,
      now,
    });
    expect(minted.token.startsWith("wrt1.")).toBe(true);
    const claims = verifyVoiceWebrtcToken(
      minted.token,
      "ws_voice_1",
      now + 1000,
    );
    expect(claims?.roomName).toBe("voice_room_alpha");
    expect(claims?.workspaceId).toBe("ws_voice_1");
    expect(
      verifyVoiceWebrtcToken(minted.token, "ws_other", now + 1000),
    ).toBeNull();
    expect(
      verifyVoiceWebrtcToken(`${minted.token}x`, "ws_voice_1", now + 1000),
    ).toBeNull();
    expect(
      verifyVoiceWebrtcToken(minted.token, "ws_voice_1", now + 301_000),
    ).toBeNull();
  });

  it("normalizes Twilio voice payloads and maps call statuses safely", () => {
    const parsed = normalizeTwilioVoicePayload({
      CallSid: "CA12345",
      From: "+14155550123",
      To: "+14155550199",
      CallStatus: "in-progress",
      SpeechResult: "How do I reset my password?",
      Confidence: "0.94",
    });
    expect(parsed).toMatchObject({
      callSid: "CA12345",
      from: "+14155550123",
      speechResult: "How do I reset my password?",
      confidence: 0.94,
    });
    expect(mapTwilioCallStatus("ringing")).toBe("ringing");
    expect(mapTwilioCallStatus("completed")).toBe("completed");
    expect(mapTwilioCallStatus("no-answer")).toBe("no_answer");
    expect(mapTwilioCallStatus("failed")).toBe("failed");

    const xml = buildTwimlGatherXml({
      sayText: 'Use <Settings> & "Reset"',
      actionUrl: "/quills-public/signed/channels/voice/integration_1/twilio",
    });
    expect(xml).toContain("&lt;Settings&gt; &amp; &quot;Reset&quot;");
    expect(xml).toContain("<Gather ");
  });

  it("binds the Twilio voice webhook strictly to twilioVoiceWebhook and fails closed when no active voice account exists", async () => {
    const route = [...registry.keys()].find(
      (r) => r.operationId === "receiveQuillsTwilioVoiceWebhook",
    );
    expect(route?.verifier).toBe(twilioVoiceWebhook);

    // Invoke handler directly with a mock DB whose channel_accounts query returns [] (disabled/deleted).
    const insertSpy = vi.fn();
    const updateSpy = vi.fn();
    const fakeDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }),
      insert: insertSpy,
      update: updateSpy,
    };

    const xml = await route!.handler({
      db: fakeDb as never,
      workspaceId: "ws_voice_1",
      credential: {
        integrationId: "integration_01h455vb4pex5vsknk084sn02q",
        type: "voice",
        config: {},
      },
      params: { integrationId: "integration_01h455vb4pex5vsknk084sn02q" },
      query: undefined,
      body: {
        CallSid: "CA_DISABLED_1",
        From: "+14155550123",
        To: "+14155550199",
        CallStatus: "ringing",
      },
      located: {
        scope: { integration: "018f55vb-4pex-5vsk-nk08-4sn02q000000" },
        deliveryId: "d1",
      },
      called: undefined,
    } as never);
    expect(xml).toBe('<?xml version="1.0" encoding="UTF-8"?><Response/>');
    expect(insertSpy).not.toHaveBeenCalled();
    expect(updateSpy).not.toHaveBeenCalled();
  });
});

const dbUrl = process.env.QUILLS_TEST_DATABASE_URL;
const h = harness("voice");
const app = new Hono<{ Variables: BaseVariables & { workspaceId: string } }>();
app.use("*", async (c, next) => {
  const userId = c.req.header("x-user");
  if (userId) c.set("userId", userId);
  c.set("user", null);
  await next();
});
app.route("/quills", voiceRouter);
app.route("/quills-public", voicePublicRouter);
app.onError((error, c) =>
  error instanceof HTTPException
    ? c.json({ message: error.message }, error.status)
    : c.json({ message: "Internal error" }, 500),
);

describe.skipIf(!dbUrl)("voice AI channel routes", () => {
  const authToken = "twilio-secret-voice-token-001";
  let integrationId = "";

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

  it("seals credentials in integrations.secrets, keeps channel_accounts secret-free, and never returns secrets", async () => {
    const putRes = await app.request(`/quills/${h.a}/channels/voice/config`, {
      method: "PUT",
      headers: { "x-user": h.owner, "content-type": "application/json" },
      body: JSON.stringify({
        provider: "twilio",
        enabled: true,
        phoneNumber: "+14155550199",
        greetingText: "Welcome to Acme Voice Support.",
        handoffNumber: "+14155550100",
        authToken,
      }),
    });
    expect(putRes.status).toBe(200);
    const putBody = (await putRes.json()) as Record<string, unknown>;
    expect(putBody.hasCredentials).toBe(true);
    expect(JSON.stringify(putBody)).not.toContain(authToken);
    expect(typeof putBody.webhookUrl).toBe("string");
    integrationId = String(putBody.webhookUrl).split("/")[5]!;

    const getRes = await app.request(`/quills/${h.a}/channels/voice/config`, {
      headers: { "x-user": h.owner },
    });
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as Record<string, unknown>;
    expect(getBody.hasCredentials).toBe(true);
    expect(getBody.phoneNumber).toBe("+14155550199");
    expect(JSON.stringify(getBody)).not.toContain(authToken);

    await h.system(h.a, async (db) => {
      const [intRow] = await db
        .select()
        .from(integrations)
        .where(eq(integrations.integrationType, "voice"));
      expect(intRow?.secrets).toBeTruthy();
      expect(intRow?.secrets).not.toContain(authToken);
      expect(openCredentials(intRow!.secrets)?.authToken).toBe(authToken);

      const [acct] = await db
        .select()
        .from(channelAccounts)
        .where(eq(channelAccounts.channel, "voice"));
      expect(acct?.config).toEqual({ integrationId: intRow!.id });
      expect(JSON.stringify(acct?.config)).not.toContain(authToken);
    });
  });

  it("handles signed Twilio voice greeting, grounded KB speech turn, handoff, and session detail", async () => {
    await h.system(h.a, async (db) => {
      await db.insert(assistantSnippets).values({
        title: "Password Reset",
        content:
          "Visit settings security reset-password to send a reset link immediately.",
        audience: "public",
        enabled: true,
      });
    });

    const path = `/quills-public/signed/channels/voice/${integrationId}/twilio`;
    const url = `http://localhost${path}`;

    // Unsigned request rejected with 401.
    const badRes = await app.request(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        CallSid: "CA_BAD",
        CallStatus: "ringing",
      }).toString(),
    });
    expect(badRes.status).toBe(401);

    // 1) Initial ringing webhook greets caller with <Gather>.
    const ringRaw = new URLSearchParams({
      CallSid: "CA_VOICE_TURN_1",
      From: "+14155550123",
      To: "+14155550199",
      CallStatus: "ringing",
    }).toString();
    const ringRes = await app.request(url, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "x-twilio-signature": signTwilio(url, ringRaw, authToken),
      },
      body: ringRaw,
    });
    expect(ringRes.status).toBe(200);
    const ringXml = await ringRes.text();
    expect(ringXml).toContain("Welcome to Acme Voice Support.");
    expect(ringXml).toContain("<Gather ");

    // 2) Speech turn grounded against public snippet.
    const speechRaw = new URLSearchParams({
      CallSid: "CA_VOICE_TURN_1",
      From: "+14155550123",
      To: "+14155550199",
      CallStatus: "in-progress",
      SpeechResult: "How do I reset my password?",
    }).toString();
    const speechRes = await app.request(url, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "x-twilio-signature": signTwilio(url, speechRaw, authToken),
      },
      body: speechRaw,
    });
    expect(speechRes.status).toBe(200);
    const speechXml = await speechRes.text();
    expect(speechXml).toContain("Password Reset");

    // 2b) Repeating the exact same speech phrase on a subsequent turn must NOT hang up.
    const repeatSpeechRaw = new URLSearchParams({
      CallSid: "CA_VOICE_TURN_1",
      From: "+14155550123",
      To: "+14155550199",
      CallStatus: "in-progress",
      SpeechResult: "How do I reset my password?",
      SequenceNumber: "2",
    }).toString();
    const repeatRes = await app.request(url, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "x-twilio-signature": signTwilio(url, repeatSpeechRaw, authToken),
      },
      body: repeatSpeechRaw,
    });
    expect(repeatRes.status).toBe(200);
    const repeatXml = await repeatRes.text();
    expect(repeatXml).toContain("Password Reset");
    expect(repeatXml).toContain("<Gather ");

    // 3) List sessions + inspect transcript + manual handoff.
    const listRes = await app.request(
      `/quills/${h.a}/channels/voice/sessions`,
      {
        headers: { "x-user": h.owner },
      },
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { items: Array<{ id: string }> };
    expect(listBody.items.length).toBeGreaterThanOrEqual(1);
    const sessionId = listBody.items[0]!.id;

    const detailRes = await app.request(
      `/quills/${h.a}/channels/voice/sessions/${sessionId}`,
      { headers: { "x-user": h.owner } },
    );
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()) as {
      messages: Array<{ senderType: string; content: string }>;
    };
    expect(detail.messages.some((m) => m.senderType === "visitor")).toBe(true);
    expect(detail.messages.some((m) => m.senderType === "agent")).toBe(true);

    const handoffRes = await app.request(
      `/quills/${h.a}/channels/voice/sessions/${sessionId}/handoff`,
      {
        method: "POST",
        headers: { "x-user": h.owner, "content-type": "application/json" },
        body: JSON.stringify({ reason: "Escalated to billing" }),
      },
    );
    expect(handoffRes.status).toBe(200);
    const handed = (await handoffRes.json()) as { status: string };
    expect(handed.status).toBe("handed_off");

    // 4) Mint WebRTC token route.
    const tokenRes = await app.request(
      `/quills/${h.a}/channels/voice/webrtc-token`,
      {
        method: "POST",
        headers: { "x-user": h.owner, "content-type": "application/json" },
        body: JSON.stringify({ roomLabel: "demo" }),
      },
    );
    expect(tokenRes.status).toBe(200);
    const tokenBody = (await tokenRes.json()) as {
      token: string;
      roomName: string;
    };
    expect(verifyVoiceWebrtcToken(tokenBody.token, h.a)?.roomName).toBe(
      tokenBody.roomName,
    );

    // 5) Disabling and re-enabling voice restores the soft-deleted channel_accounts row without duplicating it.
    const disableRes = await app.request(
      `/quills/${h.a}/channels/voice/config`,
      {
        method: "PUT",
        headers: { "x-user": h.owner, "content-type": "application/json" },
        body: JSON.stringify({ provider: "twilio", enabled: false }),
      },
    );
    expect(disableRes.status).toBe(200);
    const reenableRes = await app.request(
      `/quills/${h.a}/channels/voice/config`,
      {
        method: "PUT",
        headers: { "x-user": h.owner, "content-type": "application/json" },
        body: JSON.stringify({ provider: "twilio", enabled: true }),
      },
    );
    expect(reenableRes.status).toBe(200);
    await h.system(h.a, async (db) => {
      const accts = await db
        .select({
          id: channelAccounts.id,
          deletedAt: channelAccounts.deletedAt,
        })
        .from(channelAccounts)
        .where(eq(channelAccounts.channel, "voice"));
      expect(accts).toHaveLength(1);
      expect(accts[0]?.deletedAt).toBeNull();
    });
  });
});
