import { z } from "../openapi";

export const calendarFeedProjectParam = z.object({
  projectId: z.string().openapi({
    description: "ID of the project.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});
export const calendarFeedTokenParam = z.object({
  token: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .openapi({
      description:
        "Secret token of the calendar feed: 64 lowercase hexadecimal characters.",
      example:
        "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    }),
});
export const calendarFeedDeleteParam = calendarFeedProjectParam.extend({
  id: z.string().openapi({
    description: "ID of the calendar feed.",
    example: "a1r8s4knxim5waz846getzip",
  }),
});
export const createCalendarFeedBody = z.object({
  labelIds: z
    .array(z.string().min(1))
    .max(100)
    .default([])
    .openapi({
      description:
        "IDs of up to 100 labels in the project's workspace, either workspace labels or labels on tasks. The feed includes tasks that have a label with the same name as any selected label. Labels on tasks are resolved to the workspace label with that name, which is created when missing if the caller has the `label:create` workspace permission. Labels being deleted are rejected. Omit or leave empty to include every scheduled task in the project.",
      example: ["xmsumno675r2a71rrcz68pin"],
    }),
  timeZone: z
    .string()
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, "Invalid time zone")
    .default("UTC")
    .openapi({
      description:
        "IANA time zone, such as `Europe/Berlin`, used to turn task dates into the calendar days of all-day events.",
      example: "America/New_York",
    }),
});
