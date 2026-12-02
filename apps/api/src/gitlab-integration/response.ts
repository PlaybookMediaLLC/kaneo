import { brandText } from "@kaneo/branding";
import { responseTimestamp, z } from "../openapi";

// Tokens are masked; the webhook secret needs manage_settings.
export const gitlabIntegrationSchema = z
  .object({
    id: z.string().openapi({
      description:
        "ID of the integration. Also the last segment of `webhookUrl`.",
      example: "rmj63dhunda6v4ufepcb35cq",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the GitLab project is linked to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    baseUrl: z.string().openapi({
      description: "Root URL of the GitLab instance.",
      example: "https://gitlab.example.com",
    }),
    projectPath: z.string().openapi({
      description: "Full path of the linked project, nested groups included.",
      example: "acme/platform/web",
    }),
    tokenType: z.enum(["private", "bearer"]).openapi({
      description:
        "How the stored token is sent to GitLab. `private` uses the PRIVATE-TOKEN header; `bearer` uses the Authorization header.",
      example: "private",
    }),
    maskedAccessToken: z.string().openapi({
      description:
        "The stored token with all but its first and last four characters hidden, or a fixed mask for short tokens. An empty string for callers without workspace:manage_settings.",
      example: "exam••••••oken",
    }),
    webhookUrl: z.string().optional().openapi({
      description: "Where GitLab should POST events for this project.",
      example:
        "https://api.example.com/gitlab-integration/webhook/rmj63dhunda6v4ufepcb35cq",
    }),
    webhookSecret: z.string().optional().openapi({
      description:
        "Secret token to enter in the GitLab webhook settings; GitLab sends it in the X-Gitlab-Token header. Only returned to callers with workspace:manage_settings; others get an empty string.",
      example: "0f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a6978",
    }),
    branchPattern: z.string().optional().openapi({
      description:
        "Template used to match and name branches for a task. `{slug}` is the project slug, `{number}` the task number and `{title}` the task title. Defaults to `{slug}-{number}`.",
      example: "{slug}-{number}",
    }),
    commentTaskLinkOnGitlabIssue: z
      .boolean()
      .optional()
      .openapi({
        description: brandText(
          "When on, Kaneo comments a link back to the task on each issue opened in GitLab. Issues Kaneo creates from tasks are not commented on. Defaults to `true`.",
        ),
        example: true,
      }),
    isActive: z.boolean().nullable().openapi({
      description:
        "Whether the integration syncs. `false` when syncing is paused.",
      example: true,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the integration was created, in UTC.",
      example: "2026-11-02T14:05:00.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the integration was last changed, in UTC.",
      example: "2026-11-20T09:30:00.000Z",
    }),
  })
  .openapi("GitlabIntegration", {
    description:
      "A link between a project and a GitLab project. The access token is never returned in full.",
  });

export const gitlabProjectSchema = z
  .object({
    id: z.number().openapi({
      description: "GitLab's numeric ID of the project.",
      example: 4821,
    }),
    name: z.string().openapi({
      description: "Display name of the project.",
      example: "web",
    }),
    path_with_namespace: z.string().openapi({
      description:
        "Full path of the project including its groups. Send this as `projectPath`.",
      example: "acme/platform/web",
    }),
    name_with_namespace: z.string().openapi({
      description: "Display name of the project including its groups.",
      example: "Acme / Platform / web",
    }),
    visibility: z.string().openapi({
      description:
        "Visibility of the project as reported by GitLab: `private`, `internal` or `public`.",
      example: "private",
    }),
    web_url: z.string().openapi({
      description: "URL of the project on the GitLab instance.",
      example: "https://gitlab.example.com/acme/platform/web",
    }),
  })
  .openapi("GitlabProject", {
    description: "A GitLab project the token is a member of.",
  });

export const gitlabProjectListSchema = z
  .object({
    projects: z.array(gitlabProjectSchema).openapi({
      description:
        "Projects the token is a member of, most recently active first. At most 2,500 are returned.",
    }),
  })
  .openapi("GitlabProjectList", {
    description: "GitLab projects a token can link.",
  });

export const gitlabVerificationResultSchema = z
  .object({
    isInstalled: z.boolean().openapi({
      description: "The base URL answered as a GitLab instance for this token.",
      example: true,
    }),
    hasRequiredPermissions: z.boolean().openapi({
      description:
        "Whether the token has at least the Developer role on the project, which is needed to manage issues and labels. Always `true` for tokens that report no project role, such as group or instance tokens.",
      example: true,
    }),
    projectExists: z.boolean().openapi({
      description: "Whether the token can see the project.",
      example: true,
    }),
    projectVisibility: z.string().nullable().openapi({
      description:
        "Visibility of the project: `private`, `internal` or `public`. Null when verification failed.",
      example: "private",
    }),
    missingPermissions: z.array(z.string()).openapi({
      description:
        "Roles the token still needs. Contains `Developer` when the token's role is too low; otherwise empty.",
      example: [],
    }),
    message: z.string().openapi({
      description: "A human-readable summary to show the user.",
      example: "Token can access the project.",
    }),
    failureReason: z
      .enum(["not_a_gitlab_instance", "redirected", "project_not_found"])
      .nullable()
      .openapi({
        description:
          "Why verification failed, or null when it succeeded. `not_a_gitlab_instance`: the URL did not answer like GitLab. `redirected`: the server redirected the request, usually because it forces HTTPS; use the final URL. `project_not_found`: the project does not exist or the token cannot see it.",
        example: "project_not_found",
      }),
  })
  .openapi("GitlabVerificationResult", {
    description:
      "Whether a GitLab token can reach a project with the permissions the integration needs.",
  });

export const gitlabImportResultSchema = z
  .object({
    imported: z.number().openapi({
      description: "Number of new tasks created from issues.",
      example: 12,
    }),
    updated: z.number().openapi({
      description: "Existing tasks that were refreshed from their issue.",
      example: 3,
    }),
    skipped: z.number().openapi({
      description:
        "Number of issues left out: confidential issues, issues the sync rules exclude, and linked issues whose task can no longer sync.",
      example: 1,
    }),
    errors: z
      .array(z.string())
      .optional()
      .openapi({
        description:
          "Messages for pages or individual issues and merge requests that failed, and a note when more pages remain beyond the limit. Absent when nothing failed.",
        example: ["Issue !42: Request timed out"],
      }),
  })
  .openapi("GitlabImportResult", {
    description: "Summary of a GitLab issue import.",
  });

export const gitlabDeleteResultSchema = z
  .object({
    success: z.boolean().openapi({
      description: "Always `true` when the integration was removed.",
      example: true,
    }),
    message: z.string().openapi({
      description: "A human-readable confirmation.",
      example: "GitLab integration deleted",
    }),
  })
  .openapi("GitlabDeleteResult", {
    description: "Confirmation that a GitLab integration was removed.",
  });
