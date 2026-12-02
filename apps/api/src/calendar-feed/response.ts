import { responseTimestamp, z } from "../openapi";

export const calendarFeedSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the calendar feed.",
      example: "a1r8s4knxim5waz846getzip",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the feed belongs to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    token: z.string().openapi({
      description:
        "Secret token of the feed, 64 lowercase hexadecimal characters. Subscribe at `/calendar-feed/{token}/calendar.ics`. Anyone with the token can read the feed, so treat it like a password; revoke the feed to stop access.",
      example:
        "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    }),
    labelIds: z.array(z.string()).openapi({
      description:
        "IDs of the workspace labels the feed filters by. Tasks with a label of the same name as any of them are included, so renaming a label keeps the feed working. Empty when the feed includes every scheduled task. If all of these labels are deleted, the feed has no events.",
      example: ["xmsumno675r2a71rrcz68pin"],
    }),
    timeZone: z.string().openapi({
      description:
        "IANA time zone used to compute the calendar days of the feed's all-day events.",
      example: "America/New_York",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the feed was created, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
  })
  .openapi("CalendarFeed", {
    description:
      "A secret iCalendar subscription link for a project's scheduled tasks.",
  });
