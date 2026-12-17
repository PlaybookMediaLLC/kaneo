import { describe, expect, it } from "vite-plus/test";
import { parseWakeTime, snoozeOptions } from "./snooze-time";
const now = new Date(2026, 11, 18, 10, 15);
describe("local snooze times", () => {
  it("keeps local morning presets and next-week wall time", () => {
    expect(snoozeOptions(now).map(([, date]) => date)).toEqual([
      new Date(2026, 11, 18, 13, 15),
      new Date(2026, 11, 19, 9),
      new Date(2026, 11, 21, 9),
      new Date(2026, 11, 25, 10, 15),
    ]);
  });
  it("resolves typed dates, including the next occurrence of a past weekday time", () => {
    expect(parseWakeTime("mon 9am", now)).toEqual(new Date(2026, 11, 21, 9));
    expect(parseWakeTime("fri 9am", now)).toEqual(new Date(2026, 11, 25, 9));
    expect(parseWakeTime("Friday 12:05 pm", now)).toEqual(
      new Date(2026, 11, 18, 12, 5),
    );
    expect(parseWakeTime("in 3 days", now)).toEqual(
      new Date(2026, 11, 21, 10, 15),
    );
    expect(parseWakeTime("2026-12-18T10:16", now)).toEqual(
      new Date(2026, 11, 18, 10, 16),
    );
  });
  it.each([
    "2026-12-18T10:15",
    "2027-02-29T10:00",
    "2027-01-01T24:00",
    "in 0 days",
    "mon 13pm",
    "tue 2:60",
    "never",
  ])("rejects %s", (value) => expect(parseWakeTime(value, now)).toBeNull());
});
