import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";

export const timeEntrySchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the time entry.",
      example: "qbbyakioi5zkmz7yj3ldy0g0",
    }),
    taskId: z.string().openapi({
      description: "ID of the task the time is logged against.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    userId: z.string().nullable().openapi({
      description:
        "ID of the user who logged the time. Null once that user has been removed.",
      example: "vpptt8t3d7ft91y45poatb3p",
    }),
    description: z.string().nullable().openapi({
      description: "Note about the work done. Null when none was given.",
      example: "Reviewed the login redirect fix",
    }),
    startTime: responseTimestamp.openapi({
      description: "Start of the logged time, in UTC.",
      example: "2026-11-18T09:00:00.000Z",
    }),
    endTime: nullableResponseTimestamp.openapi({
      description:
        "End of the logged time, in UTC. Null while the entry is still running.",
      example: "2026-11-18T10:30:00.000Z",
    }),
    duration: z.number().nullable().openapi({
      description:
        "Elapsed time in whole seconds, computed from startTime and endTime. Null while the entry is still running.",
      example: 5400,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the entry was created, in UTC.",
      example: "2026-11-18T09:00:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the entry was last changed, in UTC.",
      example: "2026-11-18T10:30:02.000Z",
    }),
  })
  .openapi("TimeEntry", { description: "Time logged against a task." });

export const timeEntryListSchema = z.array(
  timeEntrySchema
    .extend({
      userName: z.string().nullable().openapi({
        description:
          "Display name of the user who logged the time. Null once that user has been removed.",
        example: "Ada Lovelace",
      }),
    })
    .openapi("TimeEntryWithUser", {
      description:
        "Time logged against a task, with the name of the user who logged it.",
    }),
);
