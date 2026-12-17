// Route-module helper: framework/boundaries.test.ts applies the same import restrictions as ../framework/define-route.
import { z } from "../../openapi";
const DAY = 86400000;
export const reportDates = {
  from: z.iso.datetime({ offset: true }).max(64).openapi({
    description:
      "Start of the date range, inclusive. ISO 8601 date-time with a UTC offset.",
    example: "2026-02-01T00:00:00Z",
  }),
  to: z.iso.datetime({ offset: true }).max(64).openapi({
    description:
      "End of the date range, exclusive. ISO 8601 date-time with a UTC offset. Must be after `from` and at most 400 days later (400 otherwise).",
    example: "2026-03-01T00:00:00Z",
  }),
};
export const withinRange = (q: { from: string; to: string }) => {
  const span = Date.parse(q.to) - Date.parse(q.from);
  return span > 0 && span <= 400 * DAY;
};
export const rangeMessage =
  "`to` must be after `from` and at most 400 days later";
