import { z } from "../openapi";
import { syncProviders, syncRulesSchema } from "../plugins/sync/rules";

const syncToken = (description: string) =>
  z.string().openapi({
    description,
    example: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  });

export const syncParams = z.object({
  projectId: z.string().min(1).openapi({
    description: "ID of the project the integration belongs to.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
  provider: z.enum(syncProviders).openapi({
    description:
      "Issue tracker integration whose sync rules to use: `github`, `gitea` or `gitlab`.",
    example: "github",
  }),
});
export const rulesBody = z.object({ rules: syncRulesSchema });
export const saveRulesBody = rulesBody.extend({
  previewToken: z.string().length(64).openapi({
    description:
      "The `previewToken` returned by the preview of these exact rules, a 64-character hex string. The save fails with 409 when the integration, the selected labels or the affected tasks changed since that preview.",
    example: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  }),
});
export const resumeParams = syncParams.extend({
  linkId: z.string().min(1).openapi({
    description:
      "ID of the paused issue link, from `pausedTasks[].linkId` in the sync rules response.",
    example: "ghlz1fqn1h9zzgwvcyi4w4xd",
  }),
});
export const resumeBody = z.object({
  token: z.string().length(64).openapi({
    description:
      "The `token` returned by the review of this link, a 64-character hex string. The resume fails with 409 when the task, the issue or the integration changed since that review.",
    example: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  }),
  source: z.enum(["kaneo", "provider"]).openapi({
    description:
      "Side whose values win. `kaneo` writes the task's title, description and open or closed state to the external issue. `provider` copies the issue's title, description and state onto the task, moving it to a matching open or final column when the state differs.",
    example: "kaneo",
  }),
});

const taskSample = z.object({
  id: z.string().openapi({
    description: "ID of the task.",
    example: "bkh59p9dpz3efjy7e59v55jd",
  }),
  number: z.number().nullable().openapi({
    description:
      "Number of the task within its project. Null when the task has no number.",
    example: 42,
  }),
  title: z.string().openapi({
    description: "Title of the task.",
    example: "Fix login redirect loop",
  }),
});
export const syncPreviewSchema = z
  .object({
    isActive: z.boolean().openapi({
      description:
        "Whether the integration is turned on. Rules are saved either way, but nothing syncs while it is off.",
      example: true,
    }),
    rules: syncRulesSchema,
    labels: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "ID of the workspace label.",
            example: "xmsumno675r2a71rrcz68pin",
          }),
          name: z.string().openapi({
            description: "Display name of the label.",
            example: "Bug",
          }),
          color: z.string().openapi({
            description: "Color of the label as stored.",
            example: "red",
          }),
        }),
      )
      .openapi({
        description:
          "Workspace labels an outgoing rule can select: every workspace label that is not being deleted, sorted by ID.",
      }),
    missingLabels: z.array(z.string()).openapi({
      description:
        "Label IDs in the outgoing rule that are no longer workspace labels. While any are missing, no task matches, and saving fails with 400.",
      example: [],
    }),
    total: z.number().openapi({
      description: "Number of tasks in the project.",
      example: 120,
    }),
    matching: z.number().openapi({
      description: "Number of tasks that match the outgoing rule.",
      example: 48,
    }),
    willCreate: z.number().openapi({
      description:
        "Number of matching tasks without an issue yet, or whose issue is still being set up, that will be exported as new issues.",
      example: 5,
    }),
    willPause: z.number().openapi({
      description:
        "Number of linked tasks that do not match the rule and whose issue sync will be paused.",
      example: 3,
    }),
    needsReview: z.number().openapi({
      description:
        "Number of linked tasks that match the rule but are paused or outside the saved rule. Their sync resumes only after a review.",
      example: 2,
    }),
    paused: z.number().openapi({
      description:
        "Number of linked tasks whose sync is paused, or would be paused under these rules.",
      example: 4,
    }),
    matchingTasks: z.array(taskSample).openapi({
      description: "Up to 10 matching tasks, sorted by task ID, as a sample.",
    }),
    pausedNextCursor: z.string().nullable().openapi({
      description:
        "Task ID to send as the `after` query parameter of the get operation for the next page of `pausedTasks`. Null on the last page.",
      example: "p15q5mwm4dm31qgfyrygj35y",
    }),
    pausedTasks: z
      .array(
        taskSample.extend({
          linkId: z.string().openapi({
            description:
              "ID of the issue link, used to review and resume its sync.",
            example: "ghlz1fqn1h9zzgwvcyi4w4xd",
          }),
          url: z.string().openapi({
            description: "Web URL of the linked external issue.",
            example: "https://github.com/acme/website/issues/17",
          }),
          eligible: z.boolean().openapi({
            description:
              "Whether the task matches the rules, so its link can be reviewed and resumed.",
            example: true,
          }),
        }),
      )
      .openapi({
        description:
          "Up to 25 linked tasks whose sync is paused or would be paused, sorted by task ID. Their issue links are kept.",
      }),
    previewToken: syncToken(
      "SHA-256 hex digest binding this result to the integration's current settings, the rules, their selected labels and the affected tasks. Send it as `previewToken` to save these rules.",
    ),
  })
  .openapi("IntegrationSyncPreview", {
    description:
      "Label rules of a GitHub, Gitea or GitLab integration and the tasks they affect. Counts cover every task in the project; the task lists are samples or pages.",
  });

const syncValues = z.object({
  title: z.string().openapi({
    description: "Title of the task or issue.",
    example: "Fix login redirect loop",
  }),
  description: z.string().openapi({
    description:
      "Description of the task or issue. An empty string when there is none.",
    example: "Users are sent back to the login page after signing in.",
  }),
  state: z.enum(["open", "closed"]).openapi({
    description:
      "Open or closed state. A task counts as `closed` while it is in a final column.",
    example: "open",
  }),
});
export const resumePreviewSchema = z
  .object({
    task: taskSample.openapi({ description: "The paused task." }),
    local: syncValues.openapi({ description: "Current values of the task." }),
    remote: syncValues.openapi({
      description:
        "Current values of the external issue, read from the provider.",
    }),
    token: syncToken(
      "SHA-256 hex digest of this comparison. Send it as `token` to resume; the resume fails with 409 when anything changed since.",
    ),
  })
  .openapi("IntegrationSyncResumePreview", {
    description:
      "A comparison of a paused task and its external issue, used to choose which side's values win when sync resumes.",
  });
