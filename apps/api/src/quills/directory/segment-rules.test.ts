import { describe, it, expect } from "vite-plus/test";
import type { SegmentCondition } from "../../database/quills/schema/segments";
import { checkRules, matchingSql, validRulesSchema } from "./segment-rules";
import { intervalFor, scheduleFor } from "./segment-schedule";

describe("dynamic rules", () => {
  const valid: SegmentCondition = {
    attribute: "email",
    operator: "ends_with",
    value: "@example.test",
  };
  it.each(["off", "15m", "1h", "6h", "24h"] as const)(
    "round trips %s",
    (interval) => expect(intervalFor(scheduleFor(interval))).toBe(interval),
  );
  it("defaults absent or unknown schedules to hourly", () => {
    expect(intervalFor(null)).toBe("1h");
    expect(intervalFor({ enabled: true, pattern: "custom" })).toBe("1h");
  });
  const invalid: SegmentCondition[] = [
    { attribute: "last_active_days_ago", operator: "gt", value: 2 },
    { attribute: "email", operator: "in", value: [] },
    { attribute: "company_attr", operator: "eq", value: "ignored" },
    { attribute: "created_at_days_ago", operator: "gt", value: "now" },
    { attribute: "vote_count", operator: "contains", value: 3 },
    { attribute: "email_verified", operator: "starts_with", value: true },
    { attribute: "name", operator: "eq" },
  ];
  it.each(invalid)(
    "never silently drops a $attribute $operator condition",
    (c) => {
      const rules = { match: "all" as const, conditions: [valid, c] };
      expect(checkRules(rules)).toBe(false);
      expect(matchingSql(rules)).toBeNull();
      expect(validRulesSchema.safeParse(rules).success).toBe(false);
    },
  );
  it("accepts operator combinations on profile, company, count and age", () => {
    const rules = validRulesSchema.safeParse({
      match: "any",
      conditions: [
        valid,
        { attribute: "company_plan", operator: "in", values: ["a", "b"] },
        { attribute: "created_at_days_ago", operator: "gt", value: 0 },
        { attribute: "post_count", operator: "is_set" },
        { attribute: "company_mrr", operator: "gte", value: 12.5 },
        {
          attribute: "metadata_key",
          metadataKey: "status",
          operator: "neq",
          value: "inactive",
        },
      ],
    });
    expect(rules.success).toBe(true);
  });
});
