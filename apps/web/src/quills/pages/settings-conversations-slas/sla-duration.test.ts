import { describe, expect, it } from "vite-plus/test";
import {
  formatDurationSecs,
  MAX_TARGET_SECS,
  parseDurationToSeconds,
  splitDuration,
} from "./sla-duration";

describe("sla-duration", () => {
  it("formats seconds cleanly into d/h/m/s", () => {
    expect(formatDurationSecs(900)).toBe("15m");
    expect(formatDurationSecs(7200)).toBe("2h");
    expect(formatDurationSecs(86400)).toBe("1d");
    expect(formatDurationSecs(90)).toBe("90s");
  });

  it("splits and parses durations back to seconds", () => {
    expect(splitDuration(null)).toEqual({ amount: "", unit: "minutes" });
    expect(splitDuration(3600)).toEqual({ amount: "1", unit: "hours" });
    expect(splitDuration(172800)).toEqual({ amount: "2", unit: "days" });

    expect(parseDurationToSeconds({ amount: "", unit: "minutes" })).toBeNull();
    expect(parseDurationToSeconds({ amount: "15", unit: "minutes" })).toBe(900);
    expect(parseDurationToSeconds({ amount: "0", unit: "hours" })).toBe(
      "invalid",
    );
    expect(
      parseDurationToSeconds({
        amount: String(MAX_TARGET_SECS),
        unit: "days",
      }),
    ).toBe("invalid");
  });
});
