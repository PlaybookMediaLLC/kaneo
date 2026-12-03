import { brandText } from "@kaneo/branding";
import { responseTimestamp, z } from "../openapi";

export const importResultSchema = z
  .object({
    runId: z.string().openapi({
      description:
        "ID of the import run. Send it back as `runId` to continue or to retry completion.",
      example: "h7i3jtaehpaixygugf24uy51",
    }),
    pending: z.boolean().openapi({
      description:
        "Whether the run has more work left, either pages to read or change notifications to deliver. `false` means the import is complete.",
      example: true,
    }),
    imported: z.number().openapi({
      description:
        "Number of new tasks created from issues so far in this run.",
      example: 12,
    }),
    updated: z.number().openapi({
      description:
        "Number of existing linked tasks refreshed from their issue so far in this run.",
      example: 3,
    }),
    skipped: z.number().openapi({
      description:
        "Issues whose linked task or source disappeared or belongs to another project.",
      example: 0,
    }),
  })
  .openapi("IssueImportResult", {
    description:
      "Progress of a GitHub issue import run. Counts are cumulative for the run.",
  });

export const githubIntegrationSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the integration.",
      example: "rmj63dhunda6v4ufepcb35cq",
    }),
    projectId: z.string().openapi({
      description: "ID of the project the repository is linked to.",
      example: "cef5d6uaajgxwpe38vkp4khl",
    }),
    repositoryOwner: z.string().openapi({
      description:
        "Login of the GitHub user or organization that owns the linked repository.",
      example: "acme",
    }),
    repositoryName: z.string().openapi({
      description: "Name of the linked GitHub repository.",
      example: "website",
    }),
    installationId: z.number().nullable().openapi({
      description:
        "ID of the GitHub App installation that grants access to the repository. Null when no installation is recorded.",
      example: 51234567,
    }),
    requiresVerification: z.boolean().openapi({
      description:
        "Whether a repository administrator must reconnect the repository before it syncs. When `true`, `isActive` is `false` and imports are refused.",
      example: false,
    }),
    importProgress: importResultSchema.optional(),
    branchPattern: z.string().optional().openapi({
      description:
        "Template used to name branches created for a task. `{slug}` is the project slug, `{number}` the task number and `{title}` the task title. Defaults to `{slug}-{number}`.",
      example: "{slug}-{number}",
    }),
    commentTaskLinkOnGitHubIssue: z
      .boolean()
      .optional()
      .openapi({
        description: brandText(
          "When on, Kaneo comments a link back to the task on the linked GitHub issue. Defaults to `true`.",
        ),
        example: true,
      }),
    isActive: z.boolean().nullable().openapi({
      description:
        "Whether the integration syncs. `false` when it is paused or the repository link still needs verification.",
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
  .openapi("GitHubIntegration", {
    description:
      "A link between a project and a GitHub repository. `importProgress` is present when an issue import has run for the current repository.",
  });

export const githubAppInfoSchema = z
  .object({
    accountConnected: z.boolean().openapi({
      description:
        "Whether the caller has linked a GitHub account. Listing and linking repositories require one.",
      example: true,
    }),
    accountLinkingAvailable: z.boolean().openapi({
      description:
        "Whether GitHub sign-in is configured on this server, so the caller can link a GitHub account.",
      example: true,
    }),
    appName: z.string().nullable().openapi({
      description:
        "The configured GitHub App slug, or null when this instance has no App set up.",
      example: "acme-tasks",
    }),
  })
  .openapi("GitHubAppInfo", {
    description:
      "The GitHub App configuration and the caller's GitHub account status.",
  });

export const githubRepositorySchema = z
  .object({
    id: z.number().openapi({
      description: "GitHub's numeric ID of the repository.",
      example: 812345678,
    }),
    name: z.string().openapi({
      description: "Name of the repository without the owner.",
      example: "website",
    }),
    full_name: z.string().openapi({
      description: "Repository name with its owner, as `owner/name`.",
      example: "acme/website",
    }),
    private: z.boolean().openapi({
      description: "Whether the repository is private.",
      example: false,
    }),
    owner: z
      .object({
        login: z.string().openapi({
          description: "Login of the repository owner.",
          example: "acme",
        }),
        avatar_url: z.string().openapi({
          description: "URL of the owner's avatar image.",
          example: "https://avatars.example.com/u/1234567",
        }),
        type: z.string().openapi({
          description:
            "Kind of GitHub account, such as `User` or `Organization`.",
          example: "Organization",
        }),
      })
      .openapi("GitHubRepositoryOwner", {
        description: "The GitHub account that owns a repository.",
      }),
    description: z.string().nullable().openapi({
      description: "Description of the repository, or null when it has none.",
      example: "Marketing website",
    }),
    html_url: z.string().openapi({
      description: "URL of the repository on GitHub.",
      example: "https://github.com/acme/website",
    }),
    permissions: z
      .object({
        admin: z.boolean().openapi({
          description: "Whether the caller can administer the repository.",
          example: true,
        }),
        push: z.boolean().openapi({
          description: "Whether the caller can push to the repository.",
          example: true,
        }),
        pull: z.boolean().openapi({
          description: "Whether the caller can read the repository.",
          example: true,
        }),
      })
      .optional()
      .openapi("GitHubRepositoryPermissions", {
        description: "The caller's permissions on a repository.",
      }),
    updated_at: z.string().openapi({
      format: "date-time",
      description:
        "Time the repository was last updated on GitHub, in UTC. Empty when GitHub did not report it.",
      example: "2026-11-18T10:42:00.000Z",
    }),
    installation_id: z.number().openapi({
      description: "Which App installation this repository came through.",
      example: 51234567,
    }),
  })
  .openapi("GitHubRepository", {
    description:
      "A GitHub repository reachable through the App that the caller administers.",
  });

export const githubInstallationSchema = z
  .object({
    id: z.number().openapi({
      description: "ID of the GitHub App installation.",
      example: 51234567,
    }),
    account: z
      .object({
        login: z.string().openapi({
          description: "Login of the account the App is installed on.",
          example: "acme",
        }),
        type: z.string().openapi({
          description:
            "Kind of GitHub account, such as `User` or `Organization`.",
          example: "Organization",
        }),
      })
      .nullable()
      .openapi("GitHubInstallationAccount", {
        description:
          "The GitHub account an App installation belongs to, or null when GitHub did not report it.",
      }),
    repositories: z.array(z.string()).openapi({
      description:
        "Full names of the repositories in this response that came through this installation.",
      example: ["acme/website"],
    }),
  })
  .openapi("GitHubInstallation", {
    description: "A GitHub App installation that repositories came through.",
  });

export const githubRepositoryListSchema = z
  .object({
    repositories: z.array(githubRepositorySchema).openapi({
      description:
        "Repositories the caller administers, deduplicated within the response.",
    }),
    installations: z.array(githubInstallationSchema).openapi({
      description:
        "Installations that contributed at least one repository to this response.",
    }),
    total: z.number().openapi({
      description:
        "Number of repositories in this response, not across all pages.",
      example: 1,
    }),
    nextPage: z
      .object({
        installationPage: z.number().openapi({
          description:
            "Value to send as `installationPage` on the next request.",
          example: 1,
        }),
        repositoryPage: z.number().openapi({
          description: "Value to send as `repositoryPage` on the next request.",
          example: 2,
        }),
      })
      .nullable()
      .openapi({
        description:
          "Where to continue listing, or null when every installation has been read.",
      }),
  })
  .openapi("GitHubRepositoryList", {
    description: "One page of GitHub repositories the caller can link.",
  });

export const verificationResultSchema = z
  .object({
    isInstalled: z.boolean().openapi({
      description: "Whether the GitHub App is installed on the repository.",
      example: true,
    }),
    installationId: z.number().nullable().openapi({
      description:
        "ID of the App installation that covers the repository, or null when the App is not installed.",
      example: 51234567,
    }),
    repositoryExists: z.boolean().nullable().openapi({
      description:
        "Whether the installation can still read the repository. Null when the App is not installed, so it could not be checked.",
      example: true,
    }),
    repositoryPrivate: z.boolean().nullable().openapi({
      description:
        "Whether the repository is private. Null when the repository could not be read.",
      example: false,
    }),
    permissions: z
      .record(z.string(), z.string())
      .nullable()
      .openapi({
        description:
          "The permissions the installation currently grants, as a map of permission name to level such as `read` or `write`. Null when the App is not installed.",
        example: { issues: "write", metadata: "read" },
      }),
    hasRequiredPermissions: z.boolean().openapi({
      description:
        "Whether the installation grants every required permission. The `issues` permission must be `write` or `admin`.",
      example: true,
    }),
    missingPermissions: z.array(z.string()).openapi({
      description:
        "Permissions that must be granted before the link will work.",
      example: [],
    }),
    message: z.string().openapi({
      description: "A human-readable summary to show the user.",
      example:
        "GitHub App is properly installed and has all required permissions",
    }),
    settingsUrl: z.string().optional().openapi({
      description:
        "Where to adjust the installation on GitHub. When the App is not installed, the App's public page.",
      example: "https://github.com/settings/installations/51234567",
    }),
    installationUrl: z.string().optional().openapi({
      description:
        "Where to install the App or grant it more permissions. Absent when no App name is configured.",
      example:
        "https://github.com/apps/acme-tasks/installations/new/permissions",
    }),
  })
  .openapi("GitHubVerificationResult", {
    description:
      "Whether the GitHub App can reach a repository with the permissions the integration needs.",
  });

export const createdGithubIntegrationSchema = githubIntegrationSchema
  .partial({
    id: true,
    projectId: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
  })
  .openapi("CreatedGitHubIntegration", {
    description:
      "The integration as stored after linking. `requiresVerification` is always `false`; `branchPattern`, `commentTaskLinkOnGitHubIssue` and `importProgress` are not included.",
  });

export const deleteResultSchema = z
  .object({
    success: z.boolean().openapi({
      description: "Always `true` when the integration was removed.",
      example: true,
    }),
    message: z.string().openapi({
      description: "A human-readable confirmation.",
      example: "GitHub integration deleted",
    }),
  })
  .openapi("GitHubDeleteResult", {
    description: "Confirmation that a GitHub integration was removed.",
  });
