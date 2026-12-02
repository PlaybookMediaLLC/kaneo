import { responseTimestamp, z } from "../openapi";

export const searchResultSchema = z
  .object({
    id: z.string().openapi({
      description:
        "ID of the matched item: the task, project or workspace, or the activity for comment and activity results.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    type: z
      .enum(["task", "project", "workspace", "comment", "activity"])
      .openapi({
        description:
          "Kind of the matched item. `comment` is a comment on a task; `activity` is any other task activity, such as a status change.",
        example: "task",
      }),
    title: z.string().openapi({
      description:
        "Display title: the task title, project name or workspace name. Comments read `Comment on <task title>` and activities `<activity type> on <task title>`.",
      example: "Fix login redirect loop",
    }),
    description: z.string().optional().openapi({
      description:
        "Description of the task, project or workspace. Absent when it is empty, and for comment and activity results.",
      example: "Users are sent back to the sign-in page after signing in.",
    }),
    content: z.string().optional().openapi({
      description:
        "Matched body text, for comment and activity results. Activities get a rendered summary such as `changed status from Todo to In Progress`.",
    }),
    projectId: z.string().optional().openapi({
      description:
        "ID of the project the item belongs to, or of the project itself for project results. Absent for workspace results.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    projectName: z.string().optional().openapi({
      description:
        "Name of the project the item belongs to. Absent for project and workspace results.",
      example: "Website",
    }),
    projectSlug: z.string().optional().openapi({
      description:
        "Key of the project the item belongs to, or of the project itself, used in task short IDs such as `WEB-42`. Absent for workspace results.",
      example: "WEB",
    }),
    workspaceId: z.string().optional().openapi({
      description:
        "ID of the workspace the item belongs to, or of the workspace itself for workspace results.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    workspaceName: z.string().optional().openapi({
      description: "Name of the workspace the item belongs to.",
      example: "Acme",
    }),
    userId: z.string().optional().openapi({
      description:
        "ID of the user linked to the item: the assignee for tasks, the author for comments and activities. Absent when there is none, and for project and workspace results.",
      example: "vpptt8t3d7ft91y45poatb3p",
    }),
    userName: z.string().optional().openapi({
      description: "Display name of the user in `userId`.",
      example: "Jane Doe",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the matched item was created, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    relevanceScore: z.number().openapi({
      description:
        "Higher is a better match. Results are sorted by score, then by createdAt descending. A task found by its short ID scores 10; a match in a title or name scores 3, in a description 2; a comment or activity matched by its own text scores 2, and by its task's title 1.",
      example: 3,
    }),
    taskNumber: z.number().optional().openapi({
      description:
        "Number of the task within its project, for task, comment and activity results.",
      example: 42,
    }),
    priority: z.string().optional().openapi({
      description:
        "Priority of the task, for task results: no-priority, low, medium, high or urgent.",
      example: "high",
    }),
    status: z.string().optional().openapi({
      description:
        "Status of the task, for task results: the slug of its column, or `planned` or `archived`.",
      example: "in-progress",
    }),
  })
  .openapi("SearchResult", {
    description:
      "One search match. Which optional fields are present depends on `type`.",
  });

export const searchResponseSchema = z
  .object({
    results: z.array(searchResultSchema).openapi({
      description:
        "Matches of every requested kind in one list, sorted by `relevanceScore` and then by `createdAt`, newest first, cut to `limit`.",
    }),
    totalCount: z.number().openapi({
      description:
        "Number of matches collected before the final `limit` cut. Each kind of result is fetched up to `limit` on its own, so this is not a full count of all matches, but a value above the number of results shows that more exist.",
      example: 27,
    }),
    searchQuery: z.string().openapi({
      description: "The query that was run.",
      example: "login bug",
    }),
  })
  .openapi("SearchResponse", {
    description: "Ranked results of a global search.",
  });
