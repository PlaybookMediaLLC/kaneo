import { describe, expect, it } from "vite-plus/test";
import { createCheckoutBody } from "../../../apps/api/src/billing/schema";
import { readAssistantChannels } from "../../../apps/api/src/quills/assistant/guardrails";
import { getQuillsAssistantChannels } from "../../../apps/api/src/quills/assistant/guardrails.fixture";
import { registry } from "../../../apps/api/src/quills/framework/registry";

describe("GET /assistant/channels", () => {
  it("registers getQuillsAssistantChannels under manage_settings via defineQuillsRoute", () => {
    const route = [...registry.keys()].find(
      (entry) => entry.operationId === "getQuillsAssistantChannels",
    );
    expect(route).toBeDefined();
    expect(route?.method).toBe("get");
    expect(route?.path).toBe("/assistant/channels");
    expect(route?.action).toBe("manage_settings");
    expect(getQuillsAssistantChannels).toBeDefined();
  });

  it("returns safe defaults (off, 0.75) for all nine channels when config is absent", () => {
    const expected = [
      { channel: "messenger", mode: "off", confidenceThreshold: 0.75 },
      { channel: "email", mode: "off", confidenceThreshold: 0.75 },
      { channel: "widget", mode: "off", confidenceThreshold: 0.75 },
      { channel: "voice", mode: "off", confidenceThreshold: 0.75 },
      { channel: "whatsapp", mode: "off", confidenceThreshold: 0.75 },
      { channel: "instagram", mode: "off", confidenceThreshold: 0.75 },
      { channel: "facebook_messenger", mode: "off", confidenceThreshold: 0.75 },
      { channel: "discord", mode: "off", confidenceThreshold: 0.75 },
      { channel: "sms", mode: "off", confidenceThreshold: 0.75 },
    ];
    expect(readAssistantChannels(null)).toEqual(expected);
    expect(readAssistantChannels({})).toEqual(expected);
  });

  it("reads stored channel modes and thresholds and falls back safely on invalid entries", () => {
    const result = readAssistantChannels({
      agents: {
        agent: {
          channels: {
            widget: { mode: "auto", confidenceThreshold: 0.85 },
            email: { mode: "draft", confidenceThreshold: 0.65 },
            voice: { mode: "auto", confidenceThreshold: 0.9 },
            messenger: {
              mode: "invalid_mode",
              confidenceThreshold: Number.NaN,
            },
          },
        },
      },
    });
    expect(result).toEqual([
      { channel: "messenger", mode: "off", confidenceThreshold: 0.75 },
      { channel: "email", mode: "draft", confidenceThreshold: 0.65 },
      { channel: "widget", mode: "auto", confidenceThreshold: 0.85 },
      { channel: "voice", mode: "auto", confidenceThreshold: 0.9 },
      { channel: "whatsapp", mode: "off", confidenceThreshold: 0.75 },
      { channel: "instagram", mode: "off", confidenceThreshold: 0.75 },
      { channel: "facebook_messenger", mode: "off", confidenceThreshold: 0.75 },
      { channel: "discord", mode: "off", confidenceThreshold: 0.75 },
      { channel: "sms", mode: "off", confidenceThreshold: 0.75 },
    ]);
  });

  it("accepts all nine channels in updateQuillsAssistantChannelMode request and response schemas", () => {
    const route = [...registry.keys()].find(
      (entry) => entry.operationId === "updateQuillsAssistantChannelMode",
    );
    expect(route).toBeDefined();
    expect(route?.method).toBe("patch");
    expect(route?.path).toBe("/assistant/channels");
    expect(route?.body).toBeDefined();

    const allNineChannels = [
      "messenger",
      "email",
      "widget",
      "voice",
      "whatsapp",
      "instagram",
      "facebook_messenger",
      "discord",
      "sms",
    ] as const;

    for (const channel of allNineChannels) {
      const parsedBody = route!.body!.safeParse({
        channel,
        mode: "draft",
        confidenceThreshold: 0.8,
      });
      expect(parsedBody.success).toBe(true);
      const parsedRes = route!.response.safeParse({
        channel,
        mode: "draft",
        confidenceThreshold: 0.8,
      });
      expect(parsedRes.success).toBe(true);
    }

    expect(
      route!.body!.safeParse({ channel: "unknown_channel", mode: "draft" })
        .success,
    ).toBe(false);
  });
});

describe("createCheckoutBody schema", () => {
  it("accepts starter/growth/business and legacy personal/team subscriptions", () => {
    for (const plan of ["starter", "growth", "business", "personal", "team"]) {
      const parsed = createCheckoutBody.safeParse({
        plan,
        interval: "monthly",
      });
      expect(parsed.success).toBe(true);
    }
  });

  it("accepts one-time ai_replies_1000 pack without plan or interval", () => {
    const parsed = createCheckoutBody.safeParse({ kind: "ai_replies_1000" });
    expect(parsed.success).toBe(true);
  });

  it("rejects subscription checkout missing plan or interval", () => {
    expect(createCheckoutBody.safeParse({ kind: "subscription" }).success).toBe(
      false,
    );
    expect(createCheckoutBody.safeParse({ plan: "growth" }).success).toBe(
      false,
    );
  });
});
