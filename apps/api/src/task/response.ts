import { nullableResponseTimestamp, z } from "../openapi";
import {
  priorityDescription,
  projectIdExample,
  taskIdExample,
  taskLabelSchema,
  taskSchema,
  userIdExample,
} from "./response-core";

export {
  taskByTicketIdSchema,
  taskSchema,
  taskWithAssigneeSchema,
} from "./response-core";
export {
  boardColumnSchema,
  boardSchema,
  boardTaskSchema,
} from "./response-board";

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
