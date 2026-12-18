// Route-module helper: framework/boundaries.test.ts applies the same import restrictions as ../framework/define-route.
import { sql } from "drizzle-orm";
import type { EvaluationSchedule } from "../../database/quills/schema/segments";
import { responseTimestamp, z } from "../../openapi";

const periods = ["15m", "1h", "6h", "24h"] as const;
const patterns = {
  "15m": "*/15 * * * *",
  "1h": "0 * * * *",
  "6h": "0 */6 * * *",
  "24h": "0 0 * * *",
};
const minutes = { "15m": 15, "1h": 60, "6h": 360, "24h": 1440 };

export const intervalSchema = z.enum([...periods, "off"]).openapi({
  description:
    "Periodic refresh for a dynamic segment. Defaults to hourly. Off still allows a manual refresh and individual updates.",
  example: "1h",
});
export type Interval = z.output<typeof intervalSchema>;

export function intervalFor(schedule: EvaluationSchedule | null): Interval {
  if (schedule?.enabled === false) return "off";
  return (
    periods.find((period) => patterns[period] === schedule?.pattern) ?? "1h"
  );
}
export function scheduleFor(period: Interval): EvaluationSchedule {
  return {
    enabled: period !== "off",
    pattern: period === "off" ? patterns["1h"] : patterns[period],
  };
}

export function nextRefresh(schedule: EvaluationSchedule | null) {
  const interval = intervalFor(schedule);
  return interval === "off"
    ? null
    : sql`now() + ${minutes[interval]} * interval '1 minute'`;
}
export function changedSchedule(period: Interval, rulesChanged: boolean) {
  return {
    evaluationSchedule: scheduleFor(period),
    nextEvaluationAt: period === "off" ? null : sql`now()`,
    ...(rulesChanged && {
      evaluationStatus: null,
      evaluationError: null,
      lastEvaluatedAt: null,
      lastMemberCount: null,
    }),
  };
}

export const evaluationFields = {
  evaluationInterval: intervalSchema.nullable(),
  lastEvaluatedAt: responseTimestamp.nullable().openapi({
    description: "Time of the last successful full refresh, if any.",
    example: "2026-11-17T12:00:00.000Z",
  }),
  nextEvaluationAt: responseTimestamp.nullable().openapi({
    description: "When the next full refresh is due, if scheduled.",
    example: "2026-11-17T13:00:00.000Z",
  }),
  evaluationStatus: z
    .enum(["ok", "too_large", "invalid_rules", "failed"])
    .nullable()
    .openapi({
      description:
        "Outcome of the last refresh attempt, or null before the first attempt.",
      example: "ok",
    }),
  evaluationError: z.string().max(500).nullable().openapi({
    description:
      "Short explanation of an unsuccessful refresh, without SQL or provider details.",
    example: null,
  }),
  lastMemberCount: z.number().int().nonnegative().nullable().openapi({
    description: "Membership size after the last successful full refresh.",
    example: 12,
  }),
};
