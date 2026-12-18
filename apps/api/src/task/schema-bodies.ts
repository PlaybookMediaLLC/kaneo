// Request bodies for creating, updating, moving and importing tasks, and single-field updates.
import { z } from "../openapi";
import { MAX_TASK_POSITION } from "./controllers/next-task-position";
import { isTimeZone } from "./is-time-zone";
import { taskRecurrenceSchema } from "./recurrence/schema";
import { VALID_PRIORITIES } from "./validate-task-fields";

const projectIdExample = "cef5d6uaajgxwpe38vkp4khl";
const userIdExample = "vpptt8t3d7ft91y45poatb3p";

const priority = z.enum(VALID_PRIORITIES).openapi({
  description:
    "Priority of the task: `no-priority`, `low`, `medium`, `high` or `urgent`.",
  example: "high",
});

const customFieldInput = z.object({
  fieldId: z.string().openapi({
    description: "ID of a custom field defined on the task's project.",
    example: "ga74wz2otc2lghrx19chi8ni",
  }),
  value: z.string().openapi({
    description:
      "Value as a string, in the field type's format: a number such as `42`, `true` or `false`, a date as `YYYY-MM-DD` or ISO 8601, one dropdown option, or a JSON array of multiselect options. An empty string leaves the field unset.",
    example: "42",
  }),
});

export const createTaskBody = z.object({
  title: z.string().openapi({
    description: "Title of the task.",
    example: "Fix login redirect loop",
  }),
  description: z.string().openapi({
    description:
      "Description in Markdown. Mentions are `<kaneo-mention>` tags and images link to `/api/asset/{id}`. Send an empty string for no description.",
    example: "Users are sent back to the login page after signing in.",
  }),
  startDate: z.string().optional().openapi({
    description:
      "Start date as an ISO 8601 date or date-time. Omit for no start date. Must not be after `dueDate`.",
    example: "2026-12-01T09:00:00Z",
  }),
  dueDate: z.string().optional().openapi({
    description:
      "Due date as an ISO 8601 date or date-time. Omit for no due date.",
    example: "2026-12-15T17:00:00Z",
  }),
  priority,
  status: z.string().openapi({
    description:
      "The target column's slug, or `planned` or `archived`. An empty string falls back to `to-do`. The task is added at the end of that column.",
    example: "to-do",
  }),
  userId: z.string().optional().openapi({
    description:
      "ID of the assignee, if any. The user must be a workspace member with access to the project.",
    example: userIdExample,
  }),
  recurrence: taskRecurrenceSchema
    .optional()
    .openapi({ description: "Omit to create a task that does not repeat." }),
  draftAssetIds: z
    .array(z.string())
    .max(100)
    .optional()
    .openapi({
      description:
        "IDs of attachments staged by the caller in this project with the draft upload routes. Only assets referenced in `description` are attached to the new task.",
      example: ["yodwh0iimi26g59fib7eqzer"],
    }),
  customFields: z.array(customFieldInput).optional().openapi({
    description:
      "Custom field values for the new task. If a field appears more than once, the last value wins. Required fields without a value use their default value, or the request fails.",
  }),
});

export const updateTaskBody = z.object({
  title: z.string().openapi({
    description: "Title of the task.",
    example: "Fix login redirect loop",
  }),
  description: z.string().optional().openapi({
    description:
      "Omit to preserve the existing description when updating a list summary.",
    example: "Users are sent back to the login page after signing in.",
  }),
  startDate: z.string().optional().openapi({
    description:
      "Start date as an ISO 8601 date or date-time. Omit to clear the start date.",
    example: "2026-12-01T09:00:00Z",
  }),
  dueDate: z.string().optional().openapi({
    description:
      "Due date as an ISO 8601 date or date-time. Omit to clear the due date.",
    example: "2026-12-15T17:00:00Z",
  }),
  priority,
  status: z.string().openapi({
    description:
      "Column slug for the task, or `planned` or `archived`. Must belong to the task's project.",
    example: "in-progress",
  }),
  projectId: z.string().openapi({
    description:
      "ID of the task's current project. Use the move route to change projects.",
    example: projectIdExample,
  }),
  position: z.number().int().min(0).max(MAX_TASK_POSITION).openapi({
    description: "Order of the task within its column, ascending.",
    example: 3,
  }),
  userId: z.string().optional().openapi({
    description:
      "ID of the assignee. Omit to unassign the task. Changing the assignee requires task:assign.",
    example: userIdExample,
  }),
});

export const patchTaskBody = updateTaskBody
  .pick({ title: true, status: true, priority: true })
  .extend({
    description: z.string().nullable().openapi({
      description: "Description in Markdown. Null clears it.",
      example: "Users are sent back to the login page after signing in.",
    }),
    startDate: z.string().nullable().openapi({
      description:
        "Start date as an ISO 8601 date or date-time. Null clears it. Must not be after the due date.",
      example: "2026-12-01T09:00:00Z",
    }),
    dueDate: z.string().nullable().openapi({
      description: "Due date as an ISO 8601 date or date-time. Null clears it.",
      example: "2026-12-15T17:00:00Z",
    }),
    userId: z.string().nullable().openapi({
      description:
        "ID of the assignee. Null or an empty string unassigns. Requires task:assign.",
      example: userIdExample,
    }),
  })
  .partial()
  .refine(
    (changes) => Object.keys(changes).length > 0,
    "Provide at least one task field",
  );

export const moveTaskBody = z.object({
  destinationProjectId: z.string().openapi({
    description:
      "ID of the project to move the task to, in the same workspace as its current project.",
    example: "p2c7m1q8r4t6w9y3z5a0b2d4",
  }),
  destinationStatus: z.string().optional().openapi({
    description:
      "Column slug in the destination project. Defaults to the column with the task's current slug, or else the destination project's first column.",
    example: "to-do",
  }),
});

export const importTasksBody = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string().openapi({
          description: "Title of the task.",
          example: "Write release notes",
        }),
        description: z.string().optional().openapi({
          description: "Description in Markdown. Defaults to empty.",
          example: "Cover the new board filters.",
        }),
        status: z.string().openapi({
          description:
            "Column slug, current column name, or slugified current name. Unknown values map to planned with a warning; ambiguous names fail the task import.",
          example: "to-do",
        }),
        priority: z.string().optional().openapi({
          description:
            "Priority: `no-priority`, `low`, `medium`, `high` or `urgent`. Defaults to `low`; unknown values map to `no-priority` with a warning.",
          example: "medium",
        }),
        startDate: z.string().nullable().optional().openapi({
          description:
            "Start date as an ISO 8601 date or date-time. Null or omitted means none.",
          example: "2026-12-01",
        }),
        dueDate: z.string().nullable().optional().openapi({
          description:
            "Due date as an ISO 8601 date or date-time. Null or omitted means none.",
          example: "2026-12-15",
        }),
        userId: z.string().nullable().optional().openapi({
          description:
            "Assignable user's ID or email address. Emails match case-insensitively. Null, empty, or omitted leaves the task unassigned.",
          example: "ana@example.com",
        }),
      }),
    )
    .openapi({
      description:
        "Tasks to create, in order. Each is created on its own, so one failure does not undo the others.",
    }),
});

export const updateStatusBody = z.object({
  status: z.string().openapi({
    description:
      "Column slug to move the task to, or `planned` or `archived`. Must belong to the task's project.",
    example: "done",
  }),
});
export const updatePriorityBody = z.object({ priority });
export const updateAssigneeBody = z.object({
  userId: z.string().nullable().openapi({
    description:
      "ID of the new assignee, who must be a workspace member with access to the project. Null or an empty string unassigns.",
    example: userIdExample,
  }),
});
export const dueDateTimeZone = z
  .string()
  .max(100)
  .refine(isTimeZone, { message: "Unknown time zone" })
  .optional()
  .openapi({
    description:
      "For calendar-day due date edits, send the picker's time zone alongside its timestamp. A same-day selection before the start time uses the start time. Omit for exact instants.",
  });

export const updateDueDateBody = z.object({
  dueDate: z.string().optional().openapi({
    description:
      "Due date as an ISO 8601 date or date-time. Omit or send an empty string to clear it.",
    example: "2026-12-15T17:00:00Z",
  }),
  dueDateTimeZone,
});
export const updateRecurrenceBody = z.object({
  recurrence: z
    .union([taskRecurrenceSchema, z.null()])
    .openapi({ description: "Null stops the task from repeating." }),
});
export const updateTitleBody = z.object({
  title: z.string().openapi({
    description: "New title of the task.",
    example: "Fix login redirect loop",
  }),
});
export const updateDescriptionBody = z.object({
  description: z.string().openapi({
    description:
      "New description in Markdown. Replaces the whole description; an empty string clears it.",
    example: "Users are sent back to the login page after signing in.",
  }),
});
