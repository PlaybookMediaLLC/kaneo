import { z } from "../openapi";

export const searchQuery = z.object({
  q: z
    .string()
    .min(1, "Query must be at least 1 character")
    .max(512, "Query must not exceed 512 characters")
    .openapi({
      description:
        "Text to search for, 1 to 512 characters. Matched case-insensitively anywhere in task titles and descriptions, project and workspace names and descriptions, comment and activity text, and the titles of the tasks comments and activities belong to. A task short ID such as `WEB-42` (project key, hyphen, task number) also finds that task directly and ranks it first.",
      example: "login bug",
    }),
  type: z
    .enum(["all", "tasks", "projects", "workspaces", "comments", "activities"])
    .optional()
    .default("all")
    .openapi({
      description:
        "Kind of results to search. `all` searches everything, `tasks`, `projects` and `workspaces` search only that kind, `comments` searches only comments, and `activities` searches comments and other task activity. Defaults to `all`. Also sets the permission needed: `project:read` for `projects`, `workspace:read` for `workspaces`, `project:read` and `task:read` for `tasks`, `comments` and `activities`, and all three for `all`.",
      example: "tasks",
    }),
  workspaceId: z.string().min(1).openapi({
    description:
      "ID of the workspace to search in. Results only come from this workspace and, for tasks, comments and activities, from projects the caller can access.",
    example: "cfklow33tpuxgpxko9nxqllg",
  }),
  projectId: z.string().optional().openapi({
    description:
      "ID of a project to limit task, comment and activity results to. Project and workspace results are not filtered by it. When the caller cannot access the project, the response has no results.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
  limit: z
    .string()
    .optional()
    .default("20")
    .transform(Number)
    .pipe(
      z
        .number()
        .int("Limit must be an integer")
        .min(1, "Limit must be at least 1")
        .max(50, "Limit must not exceed 50"),
    )
    .openapi({
      description:
        "Maximum number of results to return, a whole number from 1 to 50. Defaults to 20. Each kind of result is also fetched up to this many before the lists are merged and cut.",
      example: "20",
    }),
  userEmail: z.email().optional().openapi({
    description:
      "Not used for authenticated requests: results are always scoped to the caller.",
    example: "jane@example.com",
  }),
});
