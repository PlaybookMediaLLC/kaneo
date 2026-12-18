import { describe, expect, it } from "vite-plus/test";
import {
  clampNumber,
  formatQaTimestamp,
  QA_CHANNEL_KEY,
  QA_REVIEW_STATUS_KEY,
  qaChannelLabelKey,
  slugifyCriterionId,
} from "./qa-constants";

describe("qa-constants", () => {
  it("clamps numeric values and handles NaN", () => {
    expect(clampNumber(120, 0, 100)).toBe(100);
    expect(clampNumber(-5, 1, 100)).toBe(1);
    expect(clampNumber(Number.NaN, 10, 100)).toBe(10);
    expect(clampNumber(42.6, 0, 100)).toBe(43);
  });

  it("slugifies criterion names with fallback", () => {
    expect(slugifyCriterionId("Policy Accuracy!", 0)).toBe("policy_accuracy");
    expect(slugifyCriterionId("   ", 2)).toBe("criterion_3");
  });

  it("resolves known channel and status translation keys and formats timestamps", () => {
    expect(qaChannelLabelKey("email")).toBe(QA_CHANNEL_KEY.email);
    expect(qaChannelLabelKey("github")).toBe(QA_CHANNEL_KEY.github);
    expect(qaChannelLabelKey("unknown_ch")).toBeNull();
    expect(QA_REVIEW_STATUS_KEY.added_to_eval).toBe(
      "qa-releases.qa.filters.statuses.added_to_eval",
    );
    expect(formatQaTimestamp("bad-date")).toBe("bad-date");
    expect(formatQaTimestamp("2026-01-01T00:00:00.000Z")).not.toBe("");
  });
});
