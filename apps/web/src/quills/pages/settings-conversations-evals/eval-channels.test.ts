import { describe, expect, it } from "vite-plus/test";
import {
  EVAL_CHANNEL_KEY,
  EVAL_CHANNELS,
  evalChannelLabelKey,
} from "./eval-channels";

describe("eval-channels", () => {
  it("lists all 10 guardrail eval channels with static translation keys", () => {
    expect(EVAL_CHANNELS).toEqual([
      "all",
      "messenger",
      "email",
      "widget",
      "voice",
      "whatsapp",
      "instagram",
      "facebook_messenger",
      "discord",
      "sms",
    ]);
    for (const channel of EVAL_CHANNELS) {
      expect(evalChannelLabelKey(channel)).toBe(EVAL_CHANNEL_KEY[channel]);
    }
    expect(evalChannelLabelKey("unknown")).toBeNull();
  });
});
