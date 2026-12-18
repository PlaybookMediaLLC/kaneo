// Board response schemas: BoardTask, BoardColumn and the paginated BoardResponse.
import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";
import { taskRecurrenceSchema } from "./recurrence/schema";
import {
  assigneeId,
  assigneeName,
  descriptionText,
  priorityDescription,
  projectIdExample,
  subtaskCount,
  taskExternalLinkSchema,
  taskIdExample,
  taskLabelSchema,
  userIdExample,
} from "./response-core";

export const boardTaskSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the task.",
      example: taskIdExample,
    }),
    title: z.string().openapi({
      description: "Title of the task.",
      example: "Fix login redirect loop",
    }),
    number: z.number().nullable().openapi({
      description: "Per-project counter shown as {projectSlug}-{number}.",
      example: 12,
    }),
    description: z.string().nullable().openapi({
      description: descriptionText,
      example: "Users are sent back to the login page after signing in.",
    }),
    descriptionDeferred: z.boolean().optional().openapi({
      description:
        "True when the list omits a large description; load the task detail or description pages to read it. Do not replace stored text with this null summary.",
      example: false,
    }),
    status: z.string().openapi({
      description:
        "The slug of the column the task sits in, or `planned` or `archived`.",
      example: "in-progress",
    }),
    priority: z.string().openapi({
      description: priorityDescription,
      example: "high",
    }),
    startDate: nullableResponseTimestamp.openapi({
      description: "Start date in UTC. Null when not set.",
      example: "2026-12-01T09:00:00.000Z",
    }),
    dueDate: nullableResponseTimestamp.openapi({
      description: "Due date in UTC. Null when not set.",
      example: "2026-12-15T17:00:00.000Z",
    }),
    recurrence: z.union([taskRecurrenceSchema, z.null()]).openapi({
      description:
        "Repeat rule of the task. Null when the task does not repeat.",
    }),
    position: z.number().nullable().openapi({
      description: "Order within its column, ascending.",
      example: 3,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the task was created, in UTC.",
      example: "2026-11-28T10:15:00.000Z",
    }),
    userId: z.string().nullable().openapi({
      description: "ID of the assignee. Null when the task is unassigned.",
      example: userIdExample,
    }),
    assigneeName,
    assigneeId,
    assigneeImage: z.string().nullable().openapi({
      description:
        "Avatar image URL of the assignee, such as an uploaded avatar served from `/api/user/avatar/{id}`. Null when unassigned or no image is set.",
      example: "/api/user/avatar/yodwh0iimi26g59fib7eqzer",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the task belongs to.",
      example: projectIdExample,
    }),
    isSubtask: z.boolean().optional().openapi({
      description:
        "Whether the task is a subtask of another task. Always false on public boards.",
      example: false,
    }),
    subtaskCounts: z
      .object({
        completed: z.number().int().nonnegative().openapi({
          description: subtaskCount.completed,
          example: 2,
        }),
        total: z.number().int().nonnegative().openapi({
          description: subtaskCount.total,
          example: 5,
        }),
      })
      .openapi({
        description:
          "Direct subtasks in the workspace. Completion follows the child's final columns and is preserved on archive. Public boards count only children in public projects.",
      }),
    labels: z.array(taskLabelSchema).openapi({
      description:
        "Labels on the task that fall on the current related page. Follow `relatedPage` to load the rest.",
    }),
    externalLinks: z.array(taskExternalLinkSchema).openapi({
      description:
        "External links of the task that fall on the current related page. Follow `relatedPage` to load the rest.",
    }),
  })
  .openapi("BoardTask", {
    description: "A task as shown on a board, with its labels and links.",
  });

export const boardColumnSchema = z
  .object({
    id: z.string().openapi({
      description: "The column slug, same as `slug`.",
      example: "in-progress",
    }),
    pageKey: z.string().optional().openapi({
      description:
        "Opaque key for matching a public board column across pages. Omitted on private responses.",
    }),
    columnId: z.string().optional().openapi({
      description:
        "Persistent column ID for board updates. Omitted on public boards.",
    }),
    slug: z.string().openapi({
      description: "Slug of the column, used as the `status` of its tasks.",
      example: "in-progress",
    }),
    name: z.string().openapi({
      description: "Display name of the column.",
      example: "In progress",
    }),
    icon: z.string().nullable().openapi({
      description: "Icon name of the column. Null when none is set.",
      example: "Timer",
    }),
    isFinal: z.boolean().openapi({
      description:
        "Whether tasks in this column count as completed. Moving a repeating task here creates its next occurrence.",
      example: false,
    }),
    position: z.number().optional().openapi({
      description: "Order of the column on the board, ascending.",
      example: 1,
    }),
    tasks: z.array(boardTaskSchema).openapi({
      description:
        "Tasks of the current page in this column, in the requested sort order.",
    }),
  })
  .openapi("BoardColumn", { description: "A board column with its tasks." });

export const boardSchema = z
  .object({
    data: z
      .object({
        id: z.string().openapi({
          description: "ID of the project.",
          example: projectIdExample,
        }),
        name: z.string().openapi({
          description: "Name of the project.",
          example: "Website",
        }),
        slug: z.string().openapi({
          description: "Project key used in ticket IDs such as KAN-12.",
          example: "KAN",
        }),
        icon: z.string().nullable().openapi({
          description: "Icon name of the project. Null when none is set.",
          example: "Layout",
        }),
        description: z.string().nullable().openapi({
          description:
            "Project description. Null when there is none, or when `descriptionDeferred` is true.",
          example: "Marketing site and docs.",
        }),
        descriptionDeferred: z.boolean().optional().openapi({
          description:
            "True when a project description above 64 KiB is omitted; use project detail or public project description pages for full text.",
          example: false,
        }),
        isPublic: z.boolean().nullable().openapi({
          description: "Whether the project has a public board.",
          example: false,
        }),
        includeSubtasks: z.boolean().optional().openapi({
          description:
            "Project setting for whether task views show subtasks by default.",
          example: true,
        }),
        workspaceId: z.string().openapi({
          description: "ID of the workspace that owns the project.",
          example: "cfklow33tpuxgpxko9nxqllg",
        }),
        backgroundVersion: z.string().nullable().openapi({
          description:
            "Version token of the project's background image. Null when the project has no background.",
          example: "1764583200000",
        }),
        columns: z.array(boardColumnSchema).openapi({
          description:
            "Columns of the project in board order, each with this page's tasks. Columns are paginated with `relatedPage`, but every column that holds a task on this page is included.",
        }),
        archivedTasks: z.array(boardTaskSchema).openapi({
          description: "Tasks on this page with the status `archived`.",
        }),
        plannedTasks: z.array(boardTaskSchema).openapi({
          description: "Tasks on this page with the status `planned`.",
        }),
      })
      .openapi("Board", {
        description: "A project's board for one page of tasks.",
      }),
    pagination: z
      .object({
        total: z.number().openapi({
          description: "Number of tasks matching the filters, on all pages.",
          example: 137,
        }),
        page: z.number().openapi({
          description: "Current task page, starting at 1.",
          example: 1,
        }),
        pageSize: z.number().openapi({
          description: "Maximum number of tasks per page.",
          example: 50,
        }),
        totalPages: z.number().openapi({
          description: "Number of task pages. At least 1.",
          example: 3,
        }),
        relatedPage: z.number().openapi({
          description: "Current related page, starting at 1.",
          example: 1,
        }),
        relatedPageSize: z.number().openapi({
          description:
            "Maximum number of labels, links and columns per related page. Always 100.",
          example: 100,
        }),
        relatedTotalPages: z.number().openapi({
          description:
            "Number of related pages for the current task page. At least 1.",
          example: 1,
        }),
        relatedRevision: z.string().optional().openapi({
          description:
            "Public board labels and external links revision for this task page. Restart pagination if it changes during related-page continuations. Present only on public boards.",
        }),
        revision: z.string().optional().openapi({
          description:
            "Public board content, membership and ordering revision, including related records and visible subtask progress. Restart pagination if it changes between task or related pages. Present only on public boards.",
        }),
      })
      .openapi({
        description:
          "Always paginated: 50 tasks by default, at most 100 per page. Continue through totalPages to retrieve all tasks. For each task page, follow relatedPage through relatedTotalPages to retrieve all labels, external links and columns (100 related rows per kind per request, plus up to 100 columns needed to represent the tasks).",
      })
      .openapi("BoardPagination"),
  })
  .openapi("BoardResponse", {
    description: "One page of a project board and its pagination state.",
  });
