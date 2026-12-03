import { responseTimestamp, z } from "../openapi";

export const columnSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the column.",
      example: "m4e9zz9dn4huwwyxp542ewhm",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the column belongs to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    name: z.string().openapi({
      description: "Display name of the column.",
      example: "In Progress",
    }),
    slug: z.string().openapi({
      description:
        "Identifier of the column within its project, derived from the name when the column is created and kept when it is renamed. Tasks store it as their `status`.",
      example: "in-progress",
    }),
    position: z.number().openapi({
      description:
        "Board order, ascending. Columns are always returned sorted by it.",
      example: 1,
    }),
    icon: z.string().nullable().openapi({
      description:
        "Icon name of the column, usually a Lucide icon name used by the web app. Null when none is set.",
      example: "CircleDot",
    }),
    color: z.string().nullable().openapi({
      description:
        "Color of the column, stored as given. Null when none is set.",
    }),
    isFinal: z.boolean().openapi({
      description:
        "Whether the column is a done state. Tasks in a final column count as completed: they get no overdue reminders, and a repeating task that reaches the column creates its next occurrence.",
      example: false,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the column was created, in UTC.",
      example: "2026-09-14T08:30:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the column was last changed, in UTC.",
      example: "2026-11-20T09:30:00.000Z",
    }),
  })
  .openapi("Column", {
    description:
      "A board column of a project. A task's `status` is the slug of its column. New projects start with the columns To Do, In Progress, In Review and Done.",
  });

export const columnListSchema = z.array(columnSchema);
