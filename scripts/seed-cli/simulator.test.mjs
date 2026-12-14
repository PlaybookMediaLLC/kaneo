import assert from "node:assert/strict";
import {
  createHmac,
  createPublicKey,
  generateKeyPairSync,
  verify as cryptoVerify,
} from "node:crypto";
import { createServer } from "node:net";
import { test } from "node:test";
import {
  buildBillingCreditsPayload,
  buildConversationPayload,
  buildDiscordInteractionPayload,
  buildEmailPayload,
  buildTwilioSmsPayload,
  buildTwilioVoicePayload,
  buildWhatsAppPayload,
  formatSmtpMessage,
  generateDiscordPingRequest,
  signCreemPayload,
  signMetaPayload,
  signTwilioRequest,
} from "./simulator-payloads.mjs";
import {
  formatSimulationNote,
  runSimulation,
  sendMailpitSmtpEmail,
  SIMULATION_EVENTS,
  VALID_SIMULATION_EVENTS,
} from "./simulator.mjs";

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function verifyServerDiscordSig(raw, headers, publicKeyHex) {
  const sigHex = headers["X-Signature-Ed25519"] ?? "";
  const ts = headers["X-Signature-Timestamp"] ?? "";
  const spki = Buffer.concat([
    ED25519_SPKI_PREFIX,
    Buffer.from(publicKeyHex, "hex"),
  ]);
  const keyObj = createPublicKey({ key: spki, format: "der", type: "spki" });
  return cryptoVerify(
    null,
    Buffer.from(`${ts}${raw}`, "utf8"),
    keyObj,
    Buffer.from(sigHex, "hex"),
  );
}

function verifyServerTwilioSig(url, raw, signature, authToken) {
  const entries = [...new URLSearchParams(raw).entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  let payload = url;
  for (const [k, v] of entries) payload += k + v;
  const expected = createHmac("sha1", authToken)
    .update(payload)
    .digest("base64");
  return signature === expected;
}

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers,
  });
}

function startMockSmtp(onMessage, rejectCode = null) {
  return new Promise((resolve) => {
    const server = createServer((socket) => {
      let inData = false;
      let dataBuf = "";
      let lineBuf = "";
      socket.write("220 mock-mailpit ESMTP\r\n");
      socket.on("data", (chunk) => {
        const text = chunk.toString("utf8");
        if (inData) {
          dataBuf += text;
          if (dataBuf.includes("\r\n.\r\n")) {
            inData = false;
            onMessage(dataBuf);
            socket.write("250 2.0.0 Ok: queued\r\n");
          }
          return;
        }
        lineBuf += text;
        const lines = lineBuf.split("\r\n");
        lineBuf = lines.pop() ?? "";
        for (const cmd of lines) {
          const upper = cmd.toUpperCase();
          if (upper.startsWith("EHLO")) {
            socket.write("250-mock-mailpit\r\n250 SIZE 10485760\r\n");
          } else if (upper.startsWith("MAIL FROM:") && rejectCode) {
            socket.write(`${rejectCode} Rejected\r\n`);
          } else if (
            upper.startsWith("MAIL FROM:") ||
            upper.startsWith("RCPT TO:")
          ) {
            socket.write("250 2.1.0 Ok\r\n");
          } else if (upper === "DATA") {
            inData = true;
            socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
          } else if (upper === "QUIT") {
            socket.write("221 2.0.0 Bye\r\n");
            socket.end();
          }
        }
      });
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

test("signTwilioRequest matches server verifyTwilioSignature across input types", () => {
  const token = "twilio-test-auth-token";
  const url =
    "http://127.0.0.1:1390/api/quills-public/signed/channels/voice/integration_01test/twilio";
  const params = {
    To: "+14155550190",
    CallSid: "CAsim123",
    From: "+14155550148",
    SpeechResult: "Check my invoice",
  };
  const raw = new URLSearchParams(params).toString();
  const sigFromObj = signTwilioRequest(token, url, params);
  const sigFromRaw = signTwilioRequest(token, url, raw);
  const sigFromUsp = signTwilioRequest(token, url, new URLSearchParams(params));
  assert.equal(sigFromObj, sigFromRaw);
  assert.equal(sigFromObj, sigFromUsp);
  assert.match(sigFromObj, /^[A-Za-z0-9+/]{27}=$/);
  assert.equal(verifyServerTwilioSig(url, raw, sigFromObj, token), true);
  assert.throws(() => signTwilioRequest("", url, params));
});

test("signMetaPayload and signCreemPayload match exact server HMAC-SHA256 formats", () => {
  const raw = JSON.stringify({ hello: "world" });
  const metaSig = signMetaPayload("meta-secret", raw);
  assert.match(metaSig, /^sha256=[\da-f]{64}$/);
  assert.equal(
    metaSig,
    `sha256=${createHmac("sha256", "meta-secret").update(raw).digest("hex")}`,
  );
  const creemSig = signCreemPayload("whsec_creem_test", raw);
  assert.match(creemSig, /^[\da-f]{64}$/);
  assert.equal(
    creemSig,
    createHmac("sha256", "whsec_creem_test").update(raw).digest("hex"),
  );
  assert.throws(() => signMetaPayload("", raw));
  assert.throws(() => signCreemPayload("", raw));
});

test("generateDiscordPingRequest produces server-verifiable Ed25519 PING & custom turns", () => {
  const ping = generateDiscordPingRequest();
  assert.deepEqual(ping.body, { type: 1 });
  assert.match(ping.publicKeyHex, /^[\da-f]{64}$/);
  assert.match(ping.signatureHex, /^[\da-f]{128}$/);
  assert.equal(
    verifyServerDiscordSig(ping.rawBody, ping.headers, ping.publicKeyHex),
    true,
  );

  const pair = generateKeyPairSync("ed25519");
  const customBody = buildDiscordInteractionPayload({
    messageText: "Need SSO",
  });
  assert.equal(customBody.type, 2);
  const signed = generateDiscordPingRequest({
    privateKey: pair.privateKey,
    timestamp: 1700000000,
    body: customBody,
  });
  assert.equal(signed.timestamp, "1700000000");
  assert.equal(
    verifyServerDiscordSig(signed.rawBody, signed.headers, signed.publicKeyHex),
    true,
  );
});

test("payload builders match server schemas and SMTP dot-stuffs leading periods", () => {
  const email = buildEmailPayload({ messageText: "Line 1\n.Dot line" });
  const wire = formatSmtpMessage(email);
  assert.match(wire, /\r\n\.\.Dot line\r\n\.\r\n$/);

  const conv = buildConversationPayload({ messageText: "Hello support" });
  assert.equal(conv.content, "Hello support");
  assert.ok(conv.idempotencyKey.startsWith("sim_"));
  assert.deepEqual(conv.attachmentIds, []);

  const voice = buildTwilioVoicePayload({ messageText: "Billing question" });
  assert.equal(voice.To, "+14155550190");
  assert.equal(voice.SpeechResult, "Billing question");

  const wa = buildWhatsAppPayload({ messageText: "WhatsApp hello" });
  assert.equal(wa.object, "whatsapp_business_account");
  assert.equal(
    wa.entry[0].changes[0].value.messages[0].text.body,
    "WhatsApp hello",
  );

  const sms = buildTwilioSmsPayload({ messageText: "SMS hello" });
  assert.equal(sms.To, "+14155550192");
  assert.equal(sms.Body, "SMS hello");

  const ping = buildDiscordInteractionPayload();
  assert.deepEqual(ping, { type: 1 });

  const billing = buildBillingCreditsPayload({ workspaceId: "ws_123" });
  assert.equal(billing.type, "checkout.completed");
  assert.equal(billing.data.metadata.workspaceId, "ws_123");
  assert.equal(billing.data.metadata.kind, "ai_replies_1000");
});

test("sendMailpitSmtpEmail completes real loopback SMTP dialog and handles errors", async () => {
  let received = "";
  const { server, port } = await startMockSmtp((data) => {
    received = data;
  });
  try {
    const res = await runSimulation("email", {
      smtpHost: "127.0.0.1",
      smtpPort: port,
      messageText: "SMTP body\n.leading dot",
    });
    assert.equal(res.ok, true);
    assert.equal(res.status, 250);
    assert.match(received, /SMTP body\r\n\.\.leading dot\r\n\.\r\n$/);
  } finally {
    server.close();
  }

  const bad = await startMockSmtp(() => {}, 550);
  try {
    await assert.rejects(
      () =>
        sendMailpitSmtpEmail({
          host: "127.0.0.1",
          port: bad.port,
          from: "a@b.test",
          to: "c@d.test",
          subject: "Fail",
          body: "Hi",
        }),
      /SMTP expected 250, got: 550/,
    );
  } finally {
    bad.server.close();
  }
});

test("runSimulation('conversation') signs in and posts live customer conversation", async () => {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({
      url,
      method: init.method,
      headers: init.headers,
      body: init.body,
    });
    if (url.endsWith("/api/auth/sign-in/email")) {
      return jsonResponse({ user: { id: "u1" } }, 200, {
        "set-cookie": "better-auth.session_token=tok_abc; Path=/; HttpOnly",
      });
    }
    if (
      url.endsWith(
        "/api/quills-public/quills_portal_demo/support/conversations",
      )
    ) {
      assert.equal(init.headers.Cookie, "better-auth.session_token=tok_abc");
      const parsed = JSON.parse(init.body);
      assert.equal(parsed.content, "Live inbox test");
      return jsonResponse({
        conversation: { id: "conversation_01test" },
        message: { id: "conversation_message_01test" },
        replayed: false,
      });
    }
    return jsonResponse("unexpected", 500);
  };
  const res = await runSimulation("conversation", {
    apiBaseUrl: "http://127.0.0.1:1390",
    dbConfig: { demoPassword: "demo-pass-123" },
    messageText: "Live inbox test",
    fetchFn,
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 200);
  assert.match(res.detail, /conversation_01test/);
  assert.equal(calls.length, 2);
});

test("runSimulation signed channels enforce secrets and verify signatures end-to-end", async () => {
  const apiBase = "http://127.0.0.1:1390";
  const secrets = {};
  const fetchFn = async (url, init = {}) => {
    if (url === `${apiBase}/api/auth/sign-in/email`) {
      return jsonResponse({ ok: true }, 200, {
        "set-cookie": "sid=team1; Path=/",
      });
    }
    if (
      url === `${apiBase}/api/quills/quills_portal_demo/channels/voice/config`
    ) {
      if (init.method === "PUT") {
        secrets.voice = JSON.parse(init.body).authToken;
      }
      return jsonResponse({
        webhookUrl:
          "/quills-public/signed/channels/voice/integration_01v/twilio",
        hasCredentials: Boolean(secrets.voice),
        phoneNumber: "+14155550190",
      });
    }
    if (url === `${apiBase}/api/quills/quills_portal_demo/channels/messaging`) {
      return jsonResponse({
        items: [
          {
            channel: "whatsapp",
            webhookUrl:
              "/quills-public/signed/channels/meta/integration_01w/webhook",
            hasCredentials: Boolean(secrets.whatsapp),
          },
          {
            channel: "sms",
            webhookUrl:
              "/quills-public/signed/channels/twilio-sms/integration_01s/webhook",
            hasCredentials: Boolean(secrets.sms),
          },
          {
            channel: "discord",
            webhookUrl:
              "/quills-public/signed/channels/discord/integration_01d/interactions",
            hasCredentials: Boolean(secrets.discord),
          },
        ],
      });
    }
    if (url.includes("/channels/messaging/") && init.method === "PUT") {
      const ch = url.split("/").pop();
      const body = JSON.parse(init.body);
      secrets[ch] = body.appSecret || body.authToken || body.publicKey;
      const wh = {
        whatsapp: "/quills-public/signed/channels/meta/integration_01w/webhook",
        sms: "/quills-public/signed/channels/twilio-sms/integration_01s/webhook",
        discord:
          "/quills-public/signed/channels/discord/integration_01d/interactions",
      }[ch];
      return jsonResponse({
        channel: ch,
        webhookUrl: wh,
        hasCredentials: true,
      });
    }
    if (url.endsWith("/integration_01v/twilio")) {
      const valid = verifyServerTwilioSig(
        url,
        init.body,
        init.headers["X-Twilio-Signature"],
        secrets.voice,
      );
      return jsonResponse(valid ? "<Response/>" : "bad sig", valid ? 200 : 401);
    }
    if (url.endsWith("/integration_01w/webhook")) {
      const expected = signMetaPayload(secrets.whatsapp, init.body);
      const valid = init.headers["X-Hub-Signature-256"] === expected;
      return jsonResponse({ received: true, ingested: 1 }, valid ? 200 : 401);
    }
    if (url.endsWith("/integration_01s/webhook")) {
      const valid = verifyServerTwilioSig(
        url,
        init.body,
        init.headers["X-Twilio-Signature"],
        secrets.sms,
      );
      return jsonResponse({ received: true, ingested: 1 }, valid ? 200 : 401);
    }
    if (url.endsWith("/integration_01d/interactions")) {
      const valid = verifyServerDiscordSig(
        init.body,
        init.headers,
        secrets.discord,
      );
      return jsonResponse({ type: 1 }, valid ? 200 : 401);
    }
    return jsonResponse(`unhandled ${url}`, 404);
  };

  const baseOpts = {
    apiBaseUrl: apiBase,
    dbConfig: { demoPassword: "pw" },
    env: {},
    fetchFn,
  };

  // Without setupTestSecret on a freshly seeded demo workspace (secrets: null) -> 412
  const missingSecret = await runSimulation("voice", baseOpts);
  assert.equal(missingSecret.ok, false);
  assert.equal(missingSecret.status, 412);

  // With setupTestSecret -> seals via PUT and verifies cryptographic signature -> 200
  for (const ev of ["voice", "whatsapp", "sms", "discord"]) {
    const res = await runSimulation(ev, { ...baseOpts, setupTestSecret: true });
    assert.equal(res.ok, true, `${ev} failed: ${res.summary} ${res.detail}`);
    assert.equal(res.status, 200);
  }
});

test("runSimulation('billing-credits') checks CREEM_WEBHOOK_SECRET and signs properly", async () => {
  const missing = await runSimulation("billing-credits", {
    apiBaseUrl: "http://127.0.0.1:1390",
    env: {},
    root: "/nonexistent-dir-for-test",
    fetchFn: async () => {
      throw new Error("should not call fetch without secret");
    },
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.status, 412);
  assert.match(missing.summary, /CREEM_WEBHOOK_SECRET/);

  let seenSig = "";
  let seenBody = "";
  const ok = await runSimulation("billing-credits", {
    apiBaseUrl: "http://127.0.0.1:1390",
    env: { CREEM_WEBHOOK_SECRET: "creem_test_secret_123" },
    root: "/nonexistent-dir-for-test",
    fetchFn: async (url, init) => {
      assert.equal(url, "http://127.0.0.1:1390/api/billing/webhook");
      seenSig = init.headers["creem-signature"];
      seenBody = init.body;
      return jsonResponse({ processed: true, duplicate: false });
    },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.status, 200);
  assert.equal(seenSig, signCreemPayload("creem_test_secret_123", seenBody));
  const parsed = JSON.parse(seenBody);
  assert.equal(parsed.type, "checkout.completed");
  assert.equal(parsed.data.metadata.kind, "ai_replies_1000");

  const disabled = await runSimulation("billing-credits", {
    apiBaseUrl: "http://127.0.0.1:1390",
    env: { CREEM_WEBHOOK_SECRET: "creem_test_secret_123" },
    root: "/nonexistent-dir-for-test",
    fetchFn: async () => jsonResponse({ message: "Not found" }, 404),
  });
  assert.equal(disabled.ok, false);
  assert.equal(disabled.status, 404);
});

test("SIMULATION_EVENTS metadata, unknown events, network errors, and note formatting", async () => {
  assert.deepEqual(VALID_SIMULATION_EVENTS, [
    "email",
    "conversation",
    "voice",
    "whatsapp",
    "sms",
    "discord",
    "billing-credits",
  ]);
  for (const ev of SIMULATION_EVENTS) {
    assert.ok(ev.value && ev.label && ev.hint && ev.category);
  }
  const unknown = await runSimulation("nope");
  assert.equal(unknown.ok, false);
  assert.equal(unknown.status, 400);

  const down = await runSimulation("billing-credits", {
    apiBaseUrl: "http://127.0.0.1:1390",
    env: { CREEM_WEBHOOK_SECRET: "sec" },
    root: "/nonexistent",
    fetchFn: async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:1390");
    },
  });
  assert.equal(down.ok, false);
  assert.equal(down.status, 0);
  assert.match(down.detail, /ECONNREFUSED/);

  const noteText = formatSimulationNote(down);
  assert.match(noteText, /Event:\s+billing-credits/);
  assert.match(noteText, /Status:\s+FAILED \(0\)/);
});
