import { brandText } from "@kaneo/branding";
import { responseTimestamp, z } from "../openapi";

// Credentials are only ever returned masked; the webhook secret goes only to
// callers holding workspace:manage_settings.
export const giteaIntegrationSchema = z
  .object({
    id: z.string().openapi({
      description:
        "ID of the integration. Also the last segment of `webhookUrl`.",
      example: "rmj63dhunda6v4ufepcb35cq",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the Gitea repository is linked to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    baseUrl: z.string().openapi({
      description: "Root URL of the Gitea instance.",
      example: "https://gitea.example.com",
    }),
    repositoryOwner: z.string().openapi({
      description:
        "Login of the Gitea user or organization that owns the linked repository.",
      example: "acme",
    }),
    repositoryName: z.string().openapi({
      description: "Name of the linked Gitea repository.",
      example: "website",
    }),
    maskedAccessToken: z.string().openapi({
      description:
        "The stored token with all but its first and last four characters hidden, or a fixed mask for short tokens. The full token is never returned.",
      example: "exam••••••oken",
    }),
    webhookUrl: z.string().optional().openapi({
      description: "Where Gitea should POST events for this project.",
      example:
        "https://api.example.com/gitea-integration/webhook/rmj63dhunda6v4ufepcb35cq",
    }),
    webhookSecret: z.string().optional().openapi({
      description:
        "Secret to enter in the Gitea webhook settings; Gitea uses it to sign each delivery with HMAC-SHA256. Only returned to callers with workspace:manage_settings; others get an empty string.",
      example: "0f1e2d3c4b5a69780f1e2d3c4b5a69780f1e2d3c4b5a6978",
    }),
    branchPattern: z.string().optional().openapi({
      description:
        "Template used to match and name branches for a task. `{slug}` is the project slug, `{number}` the task number and `{title}` the task title. Defaults to `{slug}-{number}`.",
      example: "{slug}-{number}",
    }),
    commentTaskLinkOnGiteaIssue: z
      .boolean()
      .optional()
      .openapi({
        description: brandText(
          "When on, Kaneo comments a link back to the task on the linked Gitea issue. Defaults to `true`.",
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
  .openapi("GiteaIntegration", {
    description:
      "A link between a project and a Gitea repository. The access token is never returned in full.",
  });

export const giteaRepositorySchema = z
  .object({
    id: z.number().openapi({
      description: "Gitea's numeric ID of the repository.",
      example: 315,
    }),
    name: z.string().openapi({
      description: "Name of the repository without the owner.",
      example: "website",
    }),
    full_name: z.string().openapi({
      description: "Repository name with its owner, as `owner/name`.",
      example: "acme/website",
    }),
    owner: z
      .object({
        login: z.string().openapi({
          description:
            "Login of the repository owner. Empty when Gitea reported neither a login nor a username.",
          example: "acme",
        }),
      })
      .openapi("GiteaRepositoryOwner", {
        description: "The Gitea account that owns a repository.",
      }),
    private: z.boolean().openapi({
      description: "Whether the repository is private.",
      example: false,
    }),
    html_url: z.string().openapi({
      description: "URL of the repository on the Gitea instance.",
      example: "https://gitea.example.com/acme/website",
    }),
  })
  .openapi("GiteaRepository", {
    description: "A Gitea repository the token can reach.",
  });

export const giteaRepositoryListSchema = z
  .object({
    repositories: z.array(giteaRepositorySchema).openapi({
      description:
        "Repositories the token's user can reach, in Gitea's order. At most 2,500 are returned.",
    }),
  })
  .openapi("GiteaRepositoryList", {
    description: "Gitea repositories a token can link.",
  });

export const giteaVerificationResultSchema = z
  .object({
    isInstalled: z.boolean().openapi({
      description:
        "Whether the base URL answered as a Gitea instance and the repository was found.",
      example: true,
    }),
    hasRequiredPermissions: z.boolean().openapi({
      description:
        "Whether the token can push to or administer the repository, which is needed to manage issues.",
      example: true,
    }),
    repositoryExists: z.boolean().openapi({
      description: "Whether the token can see the repository.",
      example: true,
    }),
    repositoryPrivate: z.boolean().nullable().openapi({
      description:
        "Whether the repository is private. Null when verification failed.",
      example: false,
    }),
    missingPermissions: z.array(z.string()).openapi({
      description:
        "Permissions the token still needs. Contains `issues (write)` when the token cannot push; otherwise empty.",
      example: [],
    }),
    message: z.string().openapi({
      description: "A human-readable summary to show the user.",
      example: "Token can access the repository.",
    }),
    failureReason: z
      .enum(["not_a_gitea_instance", "redirected", "repository_not_found"])
      .nullable()
      .openapi({
        description:
          "Why verification failed, or null when it succeeded. `not_a_gitea_instance`: the URL did not answer like Gitea. `redirected`: the server redirected the request, usually because it forces HTTPS; use the final URL. `repository_not_found`: the repository does not exist or the token cannot see it.",
        example: "repository_not_found",
      }),
  })
  .openapi("GiteaVerificationResult", {
    description:
      "Whether a Gitea token can reach a repository with the permissions the integration needs.",
  });

export const giteaImportResultSchema = z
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
        "Number of issues left out: issues the sync rules exclude and linked issues whose task can no longer sync.",
      example: 1,
    }),
    errors: z
      .array(z.string())
      .optional()
      .openapi({
        description:
          "Messages for pages or individual issues and pull requests that failed. Absent when nothing failed.",
        example: ["Issue #42: Request timed out"],
      }),
  })
  .openapi("GiteaImportResult", {
    description: "Summary of a Gitea issue import.",
  });

export const giteaDeleteResultSchema = z
  .object({
    success: z.boolean().openapi({
      description: "Always `true` when the integration was removed.",
      example: true,
    }),
    message: z.string().openapi({
      description: "A human-readable confirmation.",
      example: "Gitea integration deleted",
    }),
  })
  .openapi("GiteaDeleteResult", {
    description: "Confirmation that a Gitea integration was removed.",
  });
