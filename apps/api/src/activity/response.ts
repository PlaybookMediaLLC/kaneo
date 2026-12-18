import { responseTimestamp, z } from "../openapi";

const activityTypeDescription =
  "Kind of activity. One of: `comment`, `task`, `create`, `status_changed`, `priority_changed`, `assignee_changed`, `unassigned`, `due_date_changed`, `title_changed`, `description_changed`. Other values can appear for events recorded by importers and integrations.";

export const activitySchema = z
  .object({
    id: z.string().openapi({
      description:
        "ID of the activity. For a comment, this is also the comment ID.",
      example: "si3jh727m8v762jwwzngo8cn",
    }),
    taskId: z.string().openapi({
      description: "ID of the task the activity belongs to.",
      example: "bkh59p9dpz3efjy7e59v55jd",
    }),
    type: z.string().openapi({
      description: activityTypeDescription,
      example: "comment",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the activity was recorded, in UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description:
        "Time the activity was last changed, in UTC. Differs from createdAt when a comment was edited.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    userId: z.string().nullable().openapi({
      description:
        "ID of the user who caused the activity. Null when no user is attached, such as for some imported events.",
      example: "vpptt8t3d7ft91y45poatb3p",
    }),
    content: z.string().nullable().openapi({
      description:
        "Comment body for comments, or a free-text message for other events. Null when the event's meaning is in eventData.",
      example: "Deployed to staging, ready for review.",
    }),
    eventData: z.unknown().openapi({
      description:
        "Type-specific payload, such as `{ oldStatus, newStatus }` for `status_changed`. Null for plain comments.",
    }),
    externalUserName: z.string().nullable().openapi({
      description:
        "External author of an imported or synced comment. For a status change, the display name includes the provider and the person who moved the task. Null for activity by users.",
      example: null,
    }),
    externalUserAvatar: z.string().nullable().openapi({
      description:
        "Avatar URL of the original author of an imported or synced activity. Null when unknown or not imported.",
      example: null,
    }),
    externalSource: z.string().nullable().openapi({
      description:
        "Source of the activity, such as `planka`, `trello`, `jira`, `plane`, `linear`, `kaneo`, `github`, `gitea`, or `gitlab`. Null for native activity.",
      example: null,
    }),
    externalUrl: z.string().nullable().openapi({
      description:
        "Link to the original item in the external tool. Null for native activity or when no link is known.",
      example: null,
    }),
  })
  .openapi("Activity", {
    description:
      "An entry in a task's activity feed: a comment or a system event such as a status change.",
  });

export const activityListSchema = z.array(activitySchema);

export const workspaceActivityListSchema = z.array(
  z
    .object({
      id: z.string().openapi({
        description: "ID of the activity.",
        example: "si3jh727m8v762jwwzngo8cn",
      }),
      type: z.string().openapi({
        description: activityTypeDescription,
        example: "status_changed",
      }),
      createdAt: responseTimestamp.openapi({
        description: "Time the activity was recorded, in UTC.",
        example: "2026-11-18T10:42:00.000Z",
      }),
      eventData: z.unknown().openapi({
        description:
          "Type-specific payload. For `status_changed`, `oldStatus` and `newStatus` are column slugs, and `oldStatusName` and `newStatusName` carry the current column names when they can be resolved.",
      }),
      excerpt: z.string().nullable().openapi({
        description:
          "Plain-text preview of the stored content, at most 240 characters: the comment body, or the description older system events carry instead of eventData. Null when there is no content.",
        example: "Deployed to staging, ready for review.",
      }),
      userId: z.string().nullable().openapi({
        description:
          "ID of the user who caused the activity. Null when no user is attached.",
        example: "vpptt8t3d7ft91y45poatb3p",
      }),
      userName: z.string().nullable().openapi({
        description: "Display name of that user. Null when there is no user.",
        example: "Ada Lovelace",
      }),
      userImage: z.string().nullable().openapi({
        description:
          "Avatar URL of that user. Null when the user has no avatar or there is no user.",
        example: null,
      }),
      externalUserName: z.string().nullable().openapi({
        description:
          "Display name of the original author of an imported or synced activity. Null for activity by users.",
        example: null,
      }),
      externalUserAvatar: z.string().nullable().openapi({
        description:
          "Avatar URL of the original author of an imported or synced activity. Null when unknown.",
        example: null,
      }),
      taskId: z.string().openapi({
        description: "ID of the task.",
        example: "bkh59p9dpz3efjy7e59v55jd",
      }),
      taskTitle: z.string().openapi({
        description: "Current title of the task.",
        example: "Fix login redirect",
      }),
      taskNumber: z.number().nullable().openapi({
        description:
          "Sequential number of the task within its project. The web app shows it after the project slug, as in `WEB-42`. Null when the task has no number.",
        example: 42,
      }),
      projectId: z.string().openapi({
        description: "ID of the task's project.",
        example: "cef5d6uaajgxwpe38vkp4khl",
      }),
      projectSlug: z.string().openapi({
        description: "Short slug of the task's project.",
        example: "web",
      }),
    })
    .openapi("WorkspaceActivity", {
      description:
        "A recent task event in a workspace, with the task and project it belongs to and a short excerpt instead of the full content.",
    }),
);
