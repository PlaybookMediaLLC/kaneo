import { HTTPException } from "hono/http-exception";
import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";
import { boardColumnSchema, boardTaskSchema } from "../task/response";

export const projectSchema = z
  .object({
    includeSubtasks: z.boolean().optional().openapi({
      description: "Whether task views show subtasks by default.",
      example: true,
    }),
    id: z.string().openapi({
      description: "ID of the project.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    workspaceId: z.string().openapi({
      description: "ID of the workspace that owns the project.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    backgroundVersion: z.string().nullable().openapi({
      description:
        "Version token of the project's board background image. It changes with every new background. Null when the project has no background.",
      example: "tz4a98xxat96iws9zmbrgj3a",
    }),
    slug: z.string().openapi({
      description:
        "Project key, used as the prefix of the project's task identifiers such as `WEB-12`. Unique within the workspace, ignoring case.",
      example: "WEB",
    }),
    icon: z.string().nullable().openapi({
      description:
        "Icon name of the project, usually a Lucide icon name used by the web app. Null when none is set.",
      example: "Rocket",
    }),
    name: z.string().openapi({
      description: "Display name of the project.",
      example: "Website",
    }),
    description: z.string().nullable().openapi({
      description: "Description of the project. Null when none has been set.",
      example: "Marketing site and docs.",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the project was created, in UTC.",
      example: "2026-09-14T08:30:00.000Z",
    }),
    isPublic: z.boolean().nullable().openapi({
      description:
        "Whether the project's board can be read without signing in, via `/public-project/{id}`. Null is treated as false.",
      example: false,
    }),
    archivedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the project was archived, in UTC. Null when the project is not archived. Archived projects are left out of the project list unless `includeArchived` is `true`.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    position: z.number().openapi({
      description:
        "Sidebar order of the project within its workspace, ascending from 0.",
      example: 2,
    }),
    lastTaskNumber: z.number().openapi({
      description:
        "Highest task number issued in this project; the next task gets this plus one.",
      example: 41,
    }),
  })
  .openapi("Project", {
    description:
      "A project in a workspace. It holds tasks on a board of columns, and its key prefixes its task identifiers.",
  });

export const projectStatisticsSchema = z
  .object({
    completionPercentage: z.number().openapi({
      description:
        "Share of the project's tasks with the status `done` or `archived`, as a whole-number percentage from 0 to 100. 0 when the project has no tasks.",
      example: 62,
    }),
    totalTasks: z.number().openapi({
      description: "Number of tasks in the project, of every status.",
      example: 37,
    }),
    dueDate: nullableResponseTimestamp.openapi({
      description:
        "Earliest due date among all of the project's tasks, completed ones included, in UTC. Null when no task has a due date.",
      example: "2026-12-05T00:00:00.000Z",
    }),
  })
  .openapi("ProjectStatistics", {
    description: "Task totals for a project.",
  });

export const projectListItemSchema = projectSchema
  .extend({
    statistics: projectStatisticsSchema,
    // Legacy, always empty. Fetch the board via GET /task/tasks/{id}.
    archivedTasks: z.array(boardTaskSchema).openapi({
      description:
        "Always an empty array, kept for compatibility. Load the board with `GET /task/tasks/{projectId}`.",
    }),
    plannedTasks: z.array(boardTaskSchema).openapi({
      description:
        "Always an empty array, kept for compatibility. Load the board with `GET /task/tasks/{projectId}`.",
    }),
    columns: z.array(boardColumnSchema).openapi({
      description:
        "Always an empty array, kept for compatibility. Load the columns with `GET /column/{projectId}`.",
    }),
  })
  .openapi("ProjectListItem", {
    description:
      "A project with its task statistics, as listed in a workspace.",
  });

export const projectListSchema = z.array(projectListItemSchema);

export const projectBackgroundUploadSchema = z
  .object({
    key: z.string().openapi({
      description:
        "Storage key the image is uploaded to. Pass it to the finalize request.",
      example:
        "workspace/cfklow33tpuxgpxko9nxqllg/project/cef5d6uaajgxwpe38vkp4khl/backgrounds/background-tz4a98xxat96iws9zmbrgj3a",
    }),
    uploadUrl: z.string().openapi({
      description:
        "Presigned URL to upload the image to with an HTTP PUT request. It expires after the server's presign lifetime, 300 seconds by default.",
      example:
        "https://storage.example.com/uploads/workspace/cfklow33tpuxgpxko9nxqllg/project/cef5d6uaajgxwpe38vkp4khl/backgrounds/background-tz4a98xxat96iws9zmbrgj3a?X-Amz-Signature=fake-signature",
    }),
    version: z.string().openapi({
      description:
        "Version token of the new background. Pass it to the finalize request.",
      example: "tz4a98xxat96iws9zmbrgj3a",
    }),
    headers: z.record(z.string(), z.string()).openapi({
      description:
        "Headers to send with the PUT request, such as `Content-Type` set to the requested MIME type.",
      example: { "Content-Type": "image/png" },
    }),
  })
  .openapi("ProjectBackgroundUpload", {
    description:
      "A presigned upload for a project background image. Upload the image with PUT, then call the finalize endpoint to use it.",
  });

export const projectBackgroundFinalizeSchema = z
  .object({
    url: z.string().openapi({
      description:
        "URL of the background image on the API. Its `v` query parameter is the background version, so the URL changes with every new background.",
      example:
        "https://api.example.com/project/cef5d6uaajgxwpe38vkp4khl/background?v=tz4a98xxat96iws9zmbrgj3a",
    }),
  })
  .openapi("ProjectBackgroundFinalize", {
    description: "The saved project background.",
  });
export const movedProjectSchema = projectSchema
  .extend({
    unassignedTaskCount: z.number().openapi({
      description:
        "Number of tasks whose assignee was removed because they are not a member of the destination workspace or cannot access the project there.",
      example: 3,
    }),
  })
  .openapi("MovedProject", {
    description: "A project after it was moved to another workspace.",
  });

// Storage coordinates are private implementation details, even on mutations
// that return a full database row. Preserve each endpoint's other fields.
export function toPublicProject<
  T extends {
    backgroundObjectKey: string | null;
    backgroundMimeType: string | null;
  },
>(project: T | undefined) {
  if (!project)
    throw new HTTPException(500, {
      message: "Project mutation returned no result",
    });
  const {
    backgroundObjectKey: _key,
    backgroundMimeType: _mime,
    ...publicProject
  } = project;
  return publicProject;
}
