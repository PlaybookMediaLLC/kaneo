import { z } from "../openapi";

const ISO_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;

// Date.parse alone accepts impossible calendar dates like 2024-02-31, so the
// round-trip through UTC getters rejects anything the calendar rolled over.
function isIsoTimestamp(value: string) {
  if (!ISO_TIMESTAMP.test(value) || Number.isNaN(Date.parse(value))) {
    return false;
  }

  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const probe = new Date(0);
  probe.setUTCFullYear(year, month - 1, day);

  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

const timestamp = z
  .string()
  .refine(isIsoTimestamp, "Expected an ISO 8601 timestamp")
  .openapi({ format: "date-time", example: "2026-01-31T09:00:00Z" });

export const taskIdParam = z.object({
  taskId: z.string().openapi({
    description: "ID of the task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
});

export const timeEntryParam = z.object({
  id: z.string().openapi({
    description: "ID of the time entry.",
    example: "qbbyakioi5zkmz7yj3ldy0g0",
  }),
});

const startTime = timestamp.openapi({
  description:
    "Start of the logged time, as an ISO 8601 timestamp with a `Z` or `±hh:mm` offset. Seconds and fractions are optional.",
  example: "2026-11-18T09:00:00Z",
});

const entryDescription = z.string().optional().openapi({
  description: "Note about the work done. Omit to leave it unset or unchanged.",
  example: "Reviewed the login redirect fix",
});

export const createTimeEntryBody = z.object({
  taskId: z.string().openapi({
    description: "ID of the task to log time against.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
  startTime,
  endTime: timestamp.optional().openapi({
    description:
      "End of the logged time, in the same format as startTime and not before it. Omit to start a running entry.",
    example: "2026-11-18T10:30:00Z",
  }),
  description: entryDescription,
});

export const updateTimeEntryBody = z.object({
  startTime,
  endTime: timestamp.optional().openapi({
    description:
      "End of the logged time, not before startTime. Omit to keep the current end time, so a running entry stays running.",
    example: "2026-11-18T10:30:00Z",
  }),
  description: entryDescription,
});
