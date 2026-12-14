import { pagingNumber, z } from "../openapi";
import { isStrictIsoDateString } from "../utils/validate-dates";
import { MAX_TASK_POSITION } from "./controllers/next-task-position";
import { dueDateTimeZone } from "./schema-bodies";
import { TICKET_ID_PATTERN } from "./ticket-id";

export {
  createTaskBody,
  importTasksBody,
  moveTaskBody,
  patchTaskBody,
  updateAssigneeBody,
  updateDescriptionBody,
  updateDueDateBody,
  updatePriorityBody,
  updateRecurrenceBody,
  updateStatusBody,
  updateTaskBody,
  updateTitleBody,
} from "./schema-bodies";

const taskIdExample = "bkh59p9dpz3efjy7e59v55jd";
const projectIdExample = "cef5d6uaajgxwpe38vkp4khl";
const userIdExample = "vpptt8t3d7ft91y45poatb3p";

export const taskParam = z.object({
  id: z.string().openapi({
    description: "ID of the task.",
    example: taskIdExample,
  }),
});

export const ticketIdParam = z.object({
  ticketId: z
    .string()
    .max(128)
    .refine((value) => TICKET_ID_PATTERN.test(value), "Invalid task ticket ID")
    .openapi({
      description:
        "Ticket ID: the project's key (its slug), a hyphen and the task number, e.g. KAN-12. The key is matched case-insensitively.",
      example: "KAN-12",
    }),
});

export const ticketIdQuery = z.object({
  workspaceId: z.string().min(1).optional().openapi({
    description: "Select a workspace if the ticket ID exists in more than one.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  workspaceSlug: z.string().min(1).max(128).optional().openapi({
    description:
      "Select a workspace by its slug instead of its ID. Matched case-insensitively, with an exact-case match preferred.",
    example: "acme",
  }),
  projectId: z.string().min(1).optional().openapi({
    description: "Select a project if the ticket ID exists more than once.",
    example: projectIdExample,
  }),
});

export const projectIdParam = z.object({
  projectId: z.string().openapi({
    description: "ID of the project.",
    example: projectIdExample,
  }),
});

export const assignedTasksQuery = z.object({
  workspaceId: z.string().min(1).openapi({
    description: "ID of the workspace to list the caller's tasks from.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  countOnly: z.enum(["true", "false"]).optional().openapi({
    description:
      "Return only the total, with an empty tasks array, without loading task rows or labels. Defaults to `false`.",
    example: "false",
  }),
});

// Required object of optional filters: a RouteParameter cannot itself be optional.
export const listTasksQuery = z.object({
  status: z.string().optional().openapi({
    description:
      "Only tasks whose status equals this column slug, or `planned` or `archived`.",
    example: "in-progress",
  }),
  priority: z.string().optional().openapi({
    description:
      "Only tasks with this priority: `no-priority`, `low`, `medium`, `high` or `urgent`.",
    example: "high",
  }),
  assigneeId: z.string().optional().openapi({
    description: "Only tasks assigned to the user with this ID.",
    example: userIdExample,
  }),
  // Number("abc") is NaN, which used to reach the limit/offset clause unchecked.
  page: pagingNumber(1, 1_000_000).optional().openapi({
    description: "Page of tasks to return, starting at 1. Defaults to 1.",
    example: 1,
  }),
  relatedPage: pagingNumber(1, 1_000_000).optional().openapi({
    description:
      "Page of related rows (labels, external links and columns) to return for the selected task page, starting at 1. Each related page holds up to 100 rows of each kind. Defaults to 1.",
    example: 1,
  }),
  limit: pagingNumber(1, 100).optional().openapi({
    description: "Number of tasks per page, from 1 to 100. Defaults to 50.",
    example: 50,
  }),
  sortBy: z
    .enum(["createdAt", "priority", "dueDate", "position", "title", "number"])
    .optional()
    .openapi({
      description:
        "Field to sort tasks by. `priority` sorts by rank (`no-priority` lowest, `urgent` highest); `position` is the order within a column. Ties are broken by task ID. Defaults to `position`.",
      example: "position",
    }),
  sortOrder: z.enum(["asc", "desc"]).optional().openapi({
    description: "Sort direction. Defaults to `asc`.",
    example: "asc",
  }),
  dueBefore: z
    .string()
    .refine(isStrictIsoDateString, "Invalid ISO 8601 date for dueBefore")
    .optional()
    .openapi({
      description:
        "Only tasks due at or before this date, as an ISO 8601 date or date-time. Tasks without a due date are excluded.",
      example: "2026-12-31T23:59:59Z",
    }),
  dueAfter: z
    .string()
    .refine(isStrictIsoDateString, "Invalid ISO 8601 date for dueAfter")
    .optional()
    .openapi({
      description:
        "Only tasks due at or after this date, as an ISO 8601 date or date-time. Tasks without a due date are excluded.",
      example: "2026-12-01T00:00:00Z",
    }),
});

export const expectedColumnSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string(),
  slug: z.string().min(1),
  projectId: z.string().min(1),
  columnId: z.string().min(1),
});

export const bulkUpdateBody = z.object({
  dueDateTimeZone,
  taskIds: z
    .array(z.string())
    .min(1)
    .openapi({
      description: "IDs of the tasks to change. All must be in one workspace.",
      example: [taskIdExample, "p15q5mwm4dm31qgfyrygj35y"],
    }),
  operation: z
    .enum([
      "updateStatus",
      "updatePriority",
      "updateAssignee",
      "delete",
      "addLabel",
      "removeLabel",
      "updateDueDate",
    ])
    .openapi({
      description:
        "Change to apply to every task. `updateStatus` moves the tasks to the column slug in `value` (task:update). `updatePriority` sets the priority in `value` (task:update). `updateAssignee` assigns the user ID in `value`, or unassigns when it is null or empty (task:assign). `delete` permanently deletes the tasks (task:delete). `addLabel` puts a copy of the label whose ID is in `value` on each task (label:update). `removeLabel` removes labels with that label's name from the tasks (label:update). `updateDueDate` sets the date in `value`, or clears it when null or omitted (task:update).",
      example: "updatePriority",
    }),
  value: z.string().nullable().optional().openapi({
    description:
      "The new value for the chosen operation. Required except for `delete` and `updateDueDate`. Unused by `delete`; null clears an assignee or due date.",
    example: "high",
  }),
  expectedColumn: expectedColumnSchema.optional().openapi({
    description:
      "For updateStatus, require planned tasks and the first open column with a unique status slug, or archive tasks from the confirmed final column. Return 409 on a stale selection or workflow. Repeated IDs count once.",
  }),
});
const surface = z.enum(["description", "comment"]).openapi({
  description:
    "Where the file is used, which decides the folder it is stored in: `description` for the task description, `comment` for a comment on the task.",
  example: "description",
});

const uploadFilename = z.string().openapi({
  description:
    "Original file name. Its extension is kept in the stored object key.",
  example: "screenshot.png",
});
const uploadContentType = z.string().openapi({
  description:
    "MIME type of the file. Must not be empty and must match the uploaded object. `image/apng`, `image/avif`, `image/gif`, `image/heic`, `image/heif`, `image/jpeg`, `image/jpg`, `image/png` and `image/webp` are stored as images; any other type is stored as an attachment.",
  example: "image/png",
});
const uploadSize = z.number().openapi({
  description:
    "Size of the file in bytes: a positive integer no larger than the server's upload limit (10 MiB by default). Must match the uploaded object.",
  example: 482133,
});

export const imageUploadBody = z.object({
  filename: uploadFilename,
  contentType: uploadContentType,
  size: uploadSize,
  surface,
});

export const finalizeImageUploadBody = z.object({
  key: z.string().openapi({
    description: "The key returned when the URL was issued.",
    example:
      "workspace/cfklow33tpuxgpxko9nxqllg/project/cef5d6uaajgxwpe38vkp4khl/task/bkh59p9dpz3efjy7e59v55jd/descriptions/screenshot-1764583200000-yodwh0iimi26g59fib7eqzer.png",
  }),
  filename: uploadFilename,
  contentType: uploadContentType,
  size: uploadSize,
  surface,
});

export const descriptionPageQuery = z.object({
  offset: pagingNumber(0, 2_000_000_000, 0).openapi({
    description:
      "Character offset to start reading from, counted in Unicode characters. Start at 0, then pass the previous page's `nextOffset`.",
    example: 0,
  }),
  version: z
    .string()
    .regex(/^[0-9]{1,10}$/)
    .optional()
    .openapi({
      description:
        "Version returned by the first page. Pass it on later pages; if the task was changed since, the request fails with 409.",
      example: "48213",
    }),
});
export const descriptionMatchesQuery = z.object({
  query: z.string().trim().min(1).max(256).openapi({
    description:
      "Text to find in the omitted descriptions, matched as a case-insensitive substring after trimming.",
    example: "redirect",
  }),
  after: z.string().min(1).max(128).optional().openapi({
    description:
      "Cursor from the previous page's `nextCursor`. Omit for the first page.",
    example: taskIdExample,
  }),
});

export const duplicateTaskBody = z.object({
  title: z.string().optional().openapi({
    description:
      "Title for the copy. Omitted or blank keeps the original task's title.",
    example: "Fix login redirect loop (copy)",
  }),
});

export const stagedImageUploadBody = imageUploadBody.extend({
  surface: z.literal("description").openapi({
    description:
      "Always `description`: staged images are for a task description.",
  }),
});
export const finalizeStagedImageUploadBody = finalizeImageUploadBody.extend({
  surface: z.literal("description").openapi({
    description:
      "Always `description`: staged images are for a task description.",
  }),
});

const MAX_REORDER_TASKS = 10_000;

export const reorderTasksBody = z.object({
  projectId: z.string().openapi({
    description: "ID of the project whose cards are reordered.",
    example: projectIdExample,
  }),
  expectedTasks: z
    .union([
      z
        .array(
          z.object({
            id: z.string().openapi({
              description: "ID of a task in an affected column.",
              example: taskIdExample,
            }),
            // A snapshot can include positions saved before the write limit existed.
            position: z
              .number()
              .int()
              .min(-2_147_483_648)
              .max(2_147_483_647)
              .nullable()
              .openapi({
                description: "Position the caller last saw for this task.",
                example: 2,
              }),
            status: z.string().openapi({
              description: "Column slug the caller last saw for this task.",
              example: "to-do",
            }),
          }),
        )
        .max(MAX_REORDER_TASKS),
      z.strictObject({
        statuses: z.array(z.string().min(1).max(1024)).min(1).max(2),
        count: z.number().int().min(1).max(2_147_483_647),
        sha256: z
          .string()
          .regex(/^[0-9a-f]{64}$/)
          .describe(
            "SHA-256 of the UTF-8 snapshot. JSON-stringify each [id, position, status] tuple without spaces, sort the strings by UTF-16 code unit and join with a single newline, without a trailing newline.",
          ),
      }),
    ])
    .optional()
    .describe(
      "Complete previous contents of affected columns or their digest for a large move. Stale snapshots return 409.",
    ),
  tasks: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "ID of a task in the project.",
          example: taskIdExample,
        }),
        position: z.number().int().min(0).max(MAX_TASK_POSITION).openapi({
          description: "New position within the column, ascending.",
          example: 1,
        }),
        status: z.string().optional().openapi({
          description:
            "Column slug to move the task to, or `planned` or `archived`. Omit to keep its column.",
          example: "in-progress",
        }),
      }),
    )
    .min(1)
    .max(MAX_REORDER_TASKS)
    .openapi({
      description:
        "New position, and optionally column, for each card. Task IDs must be unique.",
    }),
});
