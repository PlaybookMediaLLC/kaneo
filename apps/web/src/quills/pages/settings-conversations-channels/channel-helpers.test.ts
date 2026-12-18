import { describe, expect, it } from "vite-plus/test";
import {
  formatDuration,
  isHandoffEligible,
  isValidDiscordPublicKey,
  maskIdentifier,
  voiceStatusTone,
} from "./channel-helpers";

describe("channel-helpers", () => {
  it("masks identifiers without exposing middle digits", () => {
    expect(maskIdentifier(null)).toBeNull();
    expect(maskIdentifier("   ")).toBeNull();
    expect(maskIdentifier("1234")).toBe("••••");
    expect(maskIdentifier("12345678")).toBe("•••5678");
    expect(maskIdentifier("+14155550199")).toBe("+14••••0199");
  });

  it("formats call durations in mm:ss", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(-5)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(600)).toBe("10:00");
  });

  it("maps voice call statuses to tones and handoff eligibility", () => {
    expect(voiceStatusTone("completed")).toBe("success");
    expect(voiceStatusTone("ringing")).toBe("warning");
    expect(voiceStatusTone("in_progress")).toBe("warning");
    expect(voiceStatusTone("failed")).toBe("destructive");
    expect(voiceStatusTone("handed_off")).toBe("neutral");
    expect(isHandoffEligible("ringing")).toBe(true);
    expect(isHandoffEligible("in_progress")).toBe(true);
    expect(isHandoffEligible("completed")).toBe(false);
    expect(isHandoffEligible("handed_off")).toBe(false);
  });

  it("validates 64-char hexadecimal Discord public keys", () => {
    expect(isValidDiscordPublicKey("a".repeat(64))).toBe(true);
    expect(isValidDiscordPublicKey("0123456789abcdef".repeat(4))).toBe(true);
    expect(isValidDiscordPublicKey("a".repeat(63))).toBe(false);
    expect(isValidDiscordPublicKey("z".repeat(64))).toBe(false);
  });
});
