import { describe, expect, it } from "vite-plus/test";
import {
  ASSISTANT_CHANNELS,
  ASSISTANT_CHANNEL_MODES,
  CHANNEL_COPY_KEYS,
  CHANNEL_MODE_LABEL_KEYS,
  mergeAssistantChannels,
} from "./guardrails-channels";

describe("guardrails-channels", () => {
  it("provides static copy keys for every channel and mode", () => {
    expect(ASSISTANT_CHANNELS).toHaveLength(9);
    for (const channel of ASSISTANT_CHANNELS) {
      expect(CHANNEL_COPY_KEYS[channel].title).toBe(
        `ai-studio.guardrails.channels.${channel}`,
      );
      expect(CHANNEL_COPY_KEYS[channel].description).toBe(
        `ai-studio.guardrails.channels.${channel}Description`,
      );
    }
    for (const mode of ASSISTANT_CHANNEL_MODES) {
      expect(CHANNEL_MODE_LABEL_KEYS[mode]).toBe(
        `ai-studio.guardrails.channels.modes.${mode}`,
      );
    }
  });

  it("merges saved channel configs with defaults in canonical order", () => {
    const merged = mergeAssistantChannels([
      { channel: "email", mode: "draft", confidenceThreshold: 0.85 },
      { channel: "sms", mode: "auto", confidenceThreshold: 0.9 },
    ]);
    expect(merged).toHaveLength(ASSISTANT_CHANNELS.length);
    expect(merged[0]).toEqual({
      channel: "messenger",
      mode: "off",
      confidenceThreshold: 0.75,
    });
    expect(merged[1]).toEqual({
      channel: "email",
      mode: "draft",
      confidenceThreshold: 0.85,
    });
    expect(merged[8]).toEqual({
      channel: "sms",
      mode: "auto",
      confidenceThreshold: 0.9,
    });
  });
});
