// Shared response constants and the core Task, TaskLabel and TaskExternalLink schemas.
import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";
import { taskRecurrenceSchema } from "./recurrence/schema";

export const priorityDescription =
  "One of: no-priority, low, medium, high, urgent.";
export const taskIdExample = "bkh59p9dpz3efjy7e59v55jd";
export const projectIdExample = "cef5d6uaajgxwpe38vkp4khl";
export const userIdExample = "vpptt8t3d7ft91y45poatb3p";
export const descriptionText =
  "Description in Markdown. Null when the task has no stored description, or when `descriptionDeferred` is true.";
export const assigneeName = z.string().nullable().openapi({
  description:
    "Display name of the assignee. Null when the task is unassigned.",
  example: "Ana Silva",
});
export const assigneeId = z.string().nullable().openapi({
  description:
    "ID of the assignee's user account. Null when the task is unassigned.",
  example: userIdExample,
});
export const subtaskCount = {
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

export const taskLabelSchema = z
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

export const taskExternalLinkSchema = z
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
