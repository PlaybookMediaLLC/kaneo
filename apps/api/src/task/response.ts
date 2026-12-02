import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";
import { taskRecurrenceSchema } from "./recurrence/schema";

const priorityDescription = "One of: no-priority, low, medium, high, urgent.";
const taskIdExample = "bkh59p9dpz3efjy7e59v55jd";
const projectIdExample = "cef5d6uaajgxwpe38vkp4khl";
const userIdExample = "vpptt8t3d7ft91y45poatb3p";
const descriptionText =
  "Description in Markdown. Null when the task has no stored description, or when `descriptionDeferred` is true.";
const assigneeName = z.string().nullable().openapi({
  description:
    "Display name of the assignee. Null when the task is unassigned.",
  example: "Ana Silva",
});
const assigneeId = z.string().nullable().openapi({
  description:
    "ID of the assignee's user account. Null when the task is unassigned.",
  example: userIdExample,
});
const subtaskCount = {
  completed: "Number of those subtasks in a final column of their own project.",
  total: "Number of direct subtasks.",
};

export const taskSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the task.",
      example: taskIdExample,
    }),
    projectId: z.string().openapi({
      description: "ID of the project the task belongs to.",
      example: projectIdExample,
    }),
    position: z.number().nullable().openapi({
      description: "Order within its column, ascending.",
      example: 3,
    }),
    number: z.number().nullable().openapi({
      description: "Per-project counter shown as {projectSlug}-{number}.",
      example: 12,
    }),
    userId: z.string().nullable().openapi({
      description: "ID of the assignee. Null when the task is unassigned.",
      example: userIdExample,
    }),
    title: z.string().openapi({
      description: "Title of the task.",
      example: "Fix login redirect loop",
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
    recurrence: z.union([taskRecurrenceSchema, z.null()]).optional().openapi({
      description:
        "Repeat rule of the task. Null or absent when the task does not repeat.",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the task was created, in UTC.",
      example: "2026-11-28T10:15:00.000Z",
    }),
    customFields: z
      .array(
        z.object({
          fieldId: z.string().openapi({
            description: "ID of the custom field.",
            example: "ga74wz2otc2lghrx19chi8ni",
          }),
          value: z.string().openapi({
            description:
              "Stored value as a string, in the field type's format.",
            example: "42",
          }),
        }),
      )
      .optional()
      .openapi({
        description:
          "Custom field values of the task, when the response includes them.",
      }),
  })
  .openapi("Task", { description: "A task in a project." });

export const taskWithAssigneeSchema = taskSchema
  .extend({
    workspaceId: z.string().optional().openapi({
      description:
        "The workspace currently owning the task's project. Included in the detail view; omitted from the compact board view.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    columnId: z.string().nullable().openapi({
      description:
        "The referenced workflow column; null for virtual statuses and legacy tasks without a column reference.",
      example: "m4e9zz9dn4huwwyxp542ewhm",
    }),
    isSubtask: z.boolean().optional().openapi({
      description: "Whether the task is a subtask of another task.",
      example: false,
    }),
    subtaskCounts: z
      .object({
        completed: z.number().openapi({
          description: subtaskCount.completed,
          example: 2,
        }),
        total: z.number().openapi({
          description: subtaskCount.total,
          example: 5,
        }),
      })
      .optional()
      .openapi({
        description:
          "Progress of the task's direct subtasks in the workspace. Included in the board view.",
      }),
    parentSubtaskCounts: z
      .array(
        z.object({
          taskId: z.string().openapi({
            description: "ID of a parent task in the same project.",
            example: "p15q5mwm4dm31qgfyrygj35y",
          }),
          completed: z.number().openapi({
            description: subtaskCount.completed,
            example: 1,
          }),
          total: z.number().openapi({
            description: subtaskCount.total,
            example: 3,
          }),
        }),
      )
      .optional()
      .openapi({
        description:
          "Subtask progress of each parent of this task that is in the same project. Included in the board view.",
      }),
    assigneeName,
    assigneeId,
  })
  .openapi("TaskWithAssignee", {
    description:
      "A task with its assignee's name, as returned by the detail and board views.",
  });

export const taskByTicketIdSchema = taskWithAssigneeSchema
  .extend({
    workspaceId: z.string().openapi({
      description: "The workspace that owns the task's project.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
  })
  .openapi("TaskByTicketId", {
    description: "A task found by ticket ID, with the workspace that owns it.",
  });

const taskLabelSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the label copy on this task.",
      example: "xmsumno675r2a71rrcz68pin",
    }),
    name: z.string().openapi({
      description: "Display name of the label.",
      example: "Bug",
    }),
    color: z.string().openapi({
      description:
        "Color of the label, usually a color name used by the web app.",
      example: "purple",
    }),
  })
  .openapi("TaskLabel", { description: "A label on a task." });

const taskExternalLinkSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the external link.",
      example: "ghlz1fqn1h9zzgwvcyi4w4xd",
    }),
    taskId: z.string().openapi({
      description: "ID of the task the link belongs to.",
      example: taskIdExample,
    }),
    integrationId: z.string().nullable().openapi({
      description:
        "ID of the integration that created the link. Null for a link added by hand.",
      example: "rmj63dhunda6v4ufepcb35cq",
    }),
    resourceType: z.string().openapi({
      description:
        "Kind of linked resource: `url` or `pull_request` for a manual link, or an integration resource such as `issue` or `pull_request`.",
      example: "pull_request",
    }),
    externalId: z.string().openapi({
      description:
        "The provider's identifier for the resource. For a manual link, the URL, or the pull request number when it can be read from the URL.",
      example: "481",
    }),
    url: z.string().openapi({
      description: "Address of the linked resource.",
      example: "https://github.com/acme/website/pull/481",
    }),
    title: z.string().nullable().openapi({
      description: "Display title of the link. Null when none is stored.",
      example: "Fix login redirect loop",
    }),
    metadata: z
      .record(z.string(), z.unknown())
      .nullable()
      .openapi({
        description:
          "Provider-specific payload, already parsed from the stored JSON string. On public boards it holds only `state`, `merged` and `draft`.",
        example: { state: "open", draft: false },
      }),
    createdAt: responseTimestamp.openapi({
      description: "Time the link was created, in UTC.",
      example: "2026-11-28T10:20:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the link was last changed, in UTC.",
      example: "2026-11-29T08:00:00.000Z",
    }),
  })
  .openapi("TaskExternalLink", {
    description: "A link from a task to an outside resource.",
  });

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
          "Direct subtasks in the workspace; completed means a final column in the child project. Public boards count only children in public projects.",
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

export const bulkResultSchema = z
  .object({
    success: z.boolean().openapi({
      description: "Always true on success.",
      example: true,
    }),
    updatedCount: z.number().openapi({
      description:
        "Number of tasks the operation applied to. For `addLabel`, tasks that already had a label with that name are not counted; for `removeLabel`, the number of label copies removed.",
      example: 2,
    }),
  })
  .openapi("BulkTaskResult", {
    description: "Outcome of a bulk task operation.",
  });

export const moveTaskResultSchema = z
  .object({
    task: taskSchema,
    sourceProjectId: z.string().openapi({
      description: "ID of the project the task was moved out of.",
      example: projectIdExample,
    }),
    destinationProjectId: z.string().openapi({
      description: "ID of the project the task now belongs to.",
      example: "p2c7m1q8r4t6w9y3z5a0b2d4",
    }),
  })
  .openapi("MoveTaskResult", {
    description: "The moved task and the IDs of both projects.",
  });

export const taskExportSchema = z
  .object({
    project: z
      .object({
        name: z.string().openapi({
          description: "Name of the project.",
          example: "Website",
        }),
        slug: z.string().openapi({
          description: "Project key used in ticket IDs.",
          example: "KAN",
        }),
        description: z.string().nullable().openapi({
          description: "Project description. Null when there is none.",
          example: "Marketing site and docs.",
        }),
        exportedAt: z.string().openapi({
          format: "date-time",
          description: "Time the export was generated, in UTC.",
          example: "2026-12-01T12:00:00.000Z",
        }),
      })
      .openapi("TaskExportProject", {
        description: "The exported project.",
      }),
    tasks: z
      .array(
        z
          .object({
            title: z.string().openapi({
              description: "Title of the task.",
              example: "Fix login redirect loop",
            }),
            description: z.string().openapi({
              description:
                "Description in Markdown. Empty when the task has none.",
              example:
                "Users are sent back to the login page after signing in.",
            }),
            status: z.string().openapi({
              description:
                "Column slug of the task, or `planned` or `archived`.",
              example: "in-progress",
            }),
            priority: z.string().openapi({
              description: `${priorityDescription} Exported as \`low\` when unset.`,
              example: "high",
            }),
            dueDate: z.string().nullable().openapi({
              format: "date-time",
              description: "Due date in UTC. Null when not set.",
              example: "2026-12-15T17:00:00.000Z",
            }),
            startDate: z.string().nullable().openapi({
              format: "date-time",
              description: "Start date in UTC. Null when not set.",
              example: "2026-12-01T09:00:00.000Z",
            }),
            userId: z.string().nullable().openapi({
              description: "ID of the assignee. Null when unassigned.",
              example: userIdExample,
            }),
            labels: z
              .array(
                z
                  .object({
                    name: z.string().openapi({
                      description: "Display name of the label.",
                      example: "Bug",
                    }),
                    color: z.string().openapi({
                      description: "Color of the label.",
                      example: "purple",
                    }),
                  })
                  .openapi("ExportedTaskLabel", {
                    description: "A label on an exported task.",
                  }),
              )
              .openapi({
                description: "Label names and colors, without their ids.",
              }),
          })
          .openapi("ExportedTask", { description: "An exported task." }),
      )
      .openapi({
        description: "All tasks of the project, ordered by position.",
      }),
  })
  .openapi("TaskExport", {
    description:
      "A project's tasks as JSON. The `tasks` array can be sent to the import route, which ignores the labels.",
  });

export const taskImportResultSchema = z
  .object({
    results: z
      .object({
        total: z.number().openapi({
          description: "Number of tasks in the request.",
          example: 3,
        }),
        successful: z.number().openapi({
          description: "Number of tasks created.",
          example: 2,
        }),
        failed: z.number().openapi({
          description: "Number of tasks that could not be created.",
          example: 1,
        }),
        tasks: z.array(z.unknown()).openapi({
          description:
            "Per-task outcome, in request order. Each entry has `success`. A created task carries the new `task` and any `warnings`; a failed one carries `error` and the submitted `task`.",
        }),
      })
      .openapi("TaskImportSummary", {
        description: "Counts and per-task outcomes of an import.",
      }),
  })
  .openapi("TaskImportResult", { description: "Result of a task import." });

export const imageUploadSchema = z
  .object({
    key: z.string().openapi({
      description: "Object key to send back to the finalize route.",
      example:
        "workspace/cfklow33tpuxgpxko9nxqllg/project/cef5d6uaajgxwpe38vkp4khl/task/bkh59p9dpz3efjy7e59v55jd/descriptions/screenshot-1764583200000-yodwh0iimi26g59fib7eqzer.png",
    }),
    uploadUrl: z.string().openapi({
      description:
        "Presigned URL to PUT the file bytes to. It expires after a short time (5 minutes by default).",
      example:
        "https://storage.example.com/workspace/cfklow33tpuxgpxko9nxqllg/project/cef5d6uaajgxwpe38vkp4khl/task/bkh59p9dpz3efjy7e59v55jd/descriptions/screenshot-1764583200000-yodwh0iimi26g59fib7eqzer.png?X-Amz-Signature=...",
    }),
    headers: z.record(z.string(), z.string()).openapi({
      description:
        "Headers that must accompany the upload request, including Content-Type.",
      example: { "Content-Type": "image/png" },
    }),
  })
  .openapi("TaskImageUpload", {
    description: "A presigned URL for uploading one file to storage.",
  });

export const finalizedAssetSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the stored asset.",
      example: "yodwh0iimi26g59fib7eqzer",
    }),
    url: z.string().openapi({
      description:
        "Absolute URL the stored file is served from, `{API base URL}/asset/{id}`. Reference it in the description or comment; reading it requires access to the project unless the project is public.",
      example: "https://app.example.com/api/asset/yodwh0iimi26g59fib7eqzer",
    }),
  })
  .openapi("TaskImageAsset", {
    description:
      "A file stored for a task, such as an image in its description.",
  });

export const descriptionPageSchema = z
  .object({
    content: z.string().openapi({
      description:
        "Up to 32,768 Unicode characters of the description, starting at the requested offset.",
      example: "Users are sent back to the login page after signing in.",
    }),
    version: z.string().openapi({
      description:
        "Opaque version of the record holding the description, which changes whenever that record is updated. Pass it as `version` on later pages to detect edits.",
      example: "48213",
    }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset of the next page. Null when this page reaches the end.",
      example: 32768,
    }),
  })
  .openapi("TaskDescriptionPage", {
    description: "One page of a long description.",
  });
export const descriptionMatchesSchema = z
  .object({
    ids: z.array(z.string()).openapi({
      description: "IDs of matching tasks, sorted by ID. At most 100 per page.",
      example: [taskIdExample],
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor to pass as `after` for the next page. Null when there are no more matches.",
      example: null,
    }),
  })
  .openapi("TaskDescriptionMatches", {
    description: "One page of tasks whose omitted descriptions match a search.",
  });

export const assignedTasksSchema = z
  .object({
    tasks: z
      .array(
        z
          .object({
            id: z.string().openapi({
              description: "ID of the task.",
              example: taskIdExample,
            }),
            projectId: z.string().openapi({
              description: "ID of the project the task belongs to.",
              example: projectIdExample,
            }),
            number: z.number().nullable().openapi({
              description:
                "Per-project counter shown as {projectSlug}-{number}.",
              example: 12,
            }),
            title: z.string().openapi({
              description: "Title of the task.",
              example: "Fix login redirect loop",
            }),
            status: z.string().openapi({
              description:
                "The slug of the column the task sits in, or `planned`.",
              example: "in-progress",
            }),
            statusName: z.string().nullable().openapi({
              description:
                "The column's display name. Null for tasks outside a column, such as planned ones.",
              example: "In progress",
            }),
            statusIcon: z.string().nullable().openapi({
              description:
                "Icon name of the task's column. Null when the column has no icon or the task is outside a column.",
              example: "Timer",
            }),
            priority: z.string().openapi({
              description: priorityDescription,
              example: "high",
            }),
            dueDate: nullableResponseTimestamp.openapi({
              description: "Due date in UTC. Null when not set.",
              example: "2026-12-15T17:00:00.000Z",
            }),
            projectName: z.string().openapi({
              description: "Name of the task's project.",
              example: "Website",
            }),
            projectSlug: z.string().openapi({
              description: "Project key used in ticket IDs.",
              example: "KAN",
            }),
            projectIcon: z.string().nullable().openapi({
              description: "Icon name of the project. Null when none is set.",
              example: "Layout",
            }),
            labels: z.array(taskLabelSchema).openapi({
              description: "Labels on the task, sorted by name.",
            }),
          })
          .openapi("AssignedTask", {
            description: "An open task assigned to the caller.",
          }),
      )
      .openapi({
        description:
          "Up to 100 open tasks, by due date (undated last), then priority. Empty when `countOnly` is true.",
      }),
    total: z.number().openapi({
      description:
        "All open tasks assigned to the caller, including any beyond the first 100 returned.",
      example: 7,
    }),
  })
  .openapi("AssignedTasks", {
    description: "The caller's open assigned tasks in a workspace.",
  });
