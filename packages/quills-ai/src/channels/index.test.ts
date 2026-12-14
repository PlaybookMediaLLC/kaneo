import { describe, expect, it } from "vite-plus/test";
import {
  ALL_SUPPORT_CHANNELS,
  buildTwimlGatherXml,
  escapeXml,
  MESSAGING_CHANNELS,
  normalizeDiscordInteractionPayload,
  normalizeMetaWebhookPayload,
  normalizeTwilioSmsPayload,
  normalizeTwilioVoicePayload,
  VOICE_CHANNEL,
} from "./index.js";

describe("@quills/ai/channels", () => {
  it("exports canonical channel constants", () => {
    expect(MESSAGING_CHANNELS).toEqual([
      "whatsapp",
      "instagram",
      "facebook_messenger",
      "discord",
      "sms",
    ]);
    expect(VOICE_CHANNEL).toBe("voice");
    expect(ALL_SUPPORT_CHANNELS).toEqual([
      "messenger",
      "email",
      "github",
      "voice",
      "whatsapp",
      "instagram",
      "facebook_messenger",
      "discord",
      "sms",
    ]);
  });

  it("normalizes Meta WhatsApp Cloud API webhook payloads", () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [
                  { wa_id: "15551234567", profile: { name: "Ada Lovelace" } },
                ],
                messages: [
                  {
                    id: "wamid.HBgL1",
                    from: "15551234567",
                    timestamp: "1735689600",
                    text: { body: "Where is my order?" },
                    image: { link: "https://cdn.example.com/receipt.jpg" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const messages = normalizeMetaWebhookPayload("whatsapp", payload);
    expect(messages).toEqual([
      {
        provider: "whatsapp",
        externalMessageId: "wamid.HBgL1",
        externalThreadId: "15551234567",
        senderExternalId: "15551234567",
        senderName: "Ada Lovelace",
        body: "Where is my order?",
        timestampIso: "2025-01-01T00:00:00.000Z",
        mediaUrls: ["https://cdn.example.com/receipt.jpg"],
      },
    ]);
  });

  it("normalizes Meta Instagram and Facebook Messenger payloads and ignores echo messages", () => {
    const igPayload = {
      entry: [
        {
          messaging: [
            {
              sender: { id: "ig_user_1", name: "Grace" },
              timestamp: 1735689600000,
              message: {
                mid: "m_ig_1",
                text: "Do you ship to Canada?",
                attachments: [
                  { payload: { url: "https://cdn.example.com/photo.png" } },
                ],
              },
            },
            {
              sender: { id: "ig_page" },
              timestamp: 1735689605000,
              message: {
                mid: "m_echo",
                is_echo: true,
                text: "Echo from page",
              },
            },
          ],
        },
      ],
    };

    const igMessages = normalizeMetaWebhookPayload("instagram", igPayload);
    expect(igMessages).toHaveLength(1);
    expect(igMessages[0]).toEqual({
      provider: "instagram",
      externalMessageId: "m_ig_1",
      externalThreadId: "ig_user_1",
      senderExternalId: "ig_user_1",
      senderName: "Grace",
      body: "Do you ship to Canada?",
      timestampIso: "2025-01-01T00:00:00.000Z",
      mediaUrls: ["https://cdn.example.com/photo.png"],
    });

    const fbPayload = {
      entry: [
        {
          messaging: [
            {
              sender: { id: "psid_99" },
              timestamp: 1735689600000,
              message: { mid: "m_fb_1", text: "Hello Messenger!" },
            },
          ],
        },
      ],
    };
    const fbMessages = normalizeMetaWebhookPayload(
      "facebook_messenger",
      fbPayload,
    );
    expect(fbMessages).toHaveLength(1);
    expect(fbMessages[0]?.provider).toBe("facebook_messenger");
    expect(fbMessages[0]?.body).toBe("Hello Messenger!");
    expect(normalizeMetaWebhookPayload("whatsapp", null)).toEqual([]);

    // Out-of-range Unix timestamps must fall back to epoch ISO instead of throwing RangeError.
    const overflowWa = normalizeMetaWebhookPayload("whatsapp", {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: "wamid.overflow",
                    from: "15551234567",
                    timestamp: "999999999999999999",
                    text: { body: "Overflow timestamp" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(overflowWa[0]?.timestampIso).toBe("1970-01-01T00:00:00.000Z");

    const overflowFb = normalizeMetaWebhookPayload("facebook_messenger", {
      entry: [
        {
          messaging: [
            {
              sender: { id: "psid_overflow" },
              timestamp: 1e20,
              message: { mid: "m_fb_overflow", text: "Overflow ms" },
            },
          ],
        },
      ],
    });
    expect(overflowFb[0]?.timestampIso).toBe("1970-01-01T00:00:00.000Z");
  });

  it("normalizes Twilio SMS and Twilio WhatsApp form payloads", () => {
    const sms = normalizeTwilioSmsPayload(
      {
        MessageSid: "SM1234567890",
        From: "+15550001111",
        To: "+15559998888",
        Body: "Need help resetting 2FA",
        NumMedia: "2",
        MediaUrl0: "https://api.twilio.com/media/0",
        MediaUrl1: "https://api.twilio.com/media/1",
      },
      "2025-01-01T00:00:00.000Z",
    );
    expect(sms).toEqual({
      provider: "sms",
      externalMessageId: "SM1234567890",
      externalThreadId: "+15550001111",
      senderExternalId: "+15550001111",
      senderName: null,
      body: "Need help resetting 2FA",
      timestampIso: "2025-01-01T00:00:00.000Z",
      mediaUrls: [
        "https://api.twilio.com/media/0",
        "https://api.twilio.com/media/1",
      ],
    });

    const wa = normalizeTwilioSmsPayload({
      MessageSid: "SM_WA_1",
      From: "whatsapp:+15550001111",
      To: "whatsapp:+15559998888",
      ProfileName: "Linus",
      Body: "Hi from WhatsApp",
      NumMedia: "0",
    });
    expect(wa?.provider).toBe("whatsapp");
    expect(wa?.senderName).toBe("Linus");
    expect(normalizeTwilioSmsPayload({})).toBeNull();
  });

  it("normalizes Twilio Voice webhook turns", () => {
    const turn = normalizeTwilioVoicePayload({
      CallSid: "CA12345",
      From: "+15551112222",
      To: "+15553334444",
      CallStatus: "in-progress",
      SpeechResult: "I want to cancel my subscription",
      Confidence: "0.91",
      Digits: "2",
      RecordingUrl: "https://api.twilio.com/recordings/RE1",
      CallDuration: "48",
    });
    expect(turn).toEqual({
      callSid: "CA12345",
      from: "+15551112222",
      to: "+15553334444",
      callStatus: "in-progress",
      speechResult: "I want to cancel my subscription",
      confidence: 0.91,
      digits: "2",
      recordingUrl: "https://api.twilio.com/recordings/RE1",
      callDurationSecs: 48,
    });
    expect(normalizeTwilioVoicePayload({})).toBeNull();
  });

  it("normalizes Discord PING and slash-command/message interactions", () => {
    expect(normalizeDiscordInteractionPayload({ type: 1 })).toEqual({
      kind: "ping",
    });

    const slash = normalizeDiscordInteractionPayload({
      id: "int_101",
      type: 2,
      channel_id: "ch_555",
      member: {
        nick: "DevUser",
        user: { id: "usr_77", username: "dev" },
      },
      data: {
        name: "ask",
        options: [{ name: "question", value: "How do webhooks work?" }],
      },
    });
    expect(slash).toEqual({
      kind: "turn",
      externalMessageId: "int_101",
      channelId: "ch_555",
      authorId: "usr_77",
      authorName: "DevUser",
      content: "How do webhooks work?",
      commandName: "ask",
    });

    expect(normalizeDiscordInteractionPayload("bad")).toEqual({
      kind: "unsupported",
      rawType: null,
    });
  });

  it("escapes XML special characters and prevents TwiML XML injection", () => {
    expect(escapeXml(`A & B <tag attr="x" alt='y'>\u0000`)).toBe(
      "A &amp; B &lt;tag attr=&quot;x&quot; alt=&apos;y&apos;&gt;",
    );

    const injected = buildTwimlGatherXml({
      sayText: `Hi </Say><Dial>+19995551234</Dial><Say> & "quoted"`,
      actionUrl: `https://api.example.com/voice?a=1&b="><Hangup/>`,
    });
    expect(injected).toContain(
      "Hi &lt;/Say&gt;&lt;Dial&gt;+19995551234&lt;/Dial&gt;&lt;Say&gt; &amp; &quot;quoted&quot;",
    );
    expect(injected).toContain(
      'action="https://api.example.com/voice?a=1&amp;b=&quot;&gt;&lt;Hangup/&gt;"',
    );
    expect(injected).not.toContain("<Dial>");

    const handoff = buildTwimlGatherXml({
      sayText: "Transferring you now.",
      handoffNumber: "+15551234567</Number><Hangup/>",
    });
    expect(handoff).toContain(
      "<Dial><Number>+15551234567&lt;/Number&gt;&lt;Hangup/&gt;</Number></Dial>",
    );

    const hangup = buildTwimlGatherXml({
      sayText: "Goodbye!",
      hangup: true,
    });
    expect(hangup).toBe(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Goodbye!</Say><Hangup/></Response>',
    );
  });
});
