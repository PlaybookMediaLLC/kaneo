import { z } from "../openapi";

const repositoryRef = {
  repositoryOwner: z.string().min(1).max(100).openapi({
    description:
      "Login of the GitHub user or organization that owns the repository, 1 to 100 characters.",
    example: "acme",
  }),
  repositoryName: z.string().min(1).max(100).openapi({
    description:
      "Name of the GitHub repository without the owner, 1 to 100 characters.",
    example: "website",
  }),
};

export const verifyGitHubBody = z.object({
  projectId: z.string().min(1).openapi({
    description:
      "ID of the project the repository is being linked to. Used to check workspace access.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
  ...repositoryRef,
});

export const createGitHubBody = z.object(repositoryRef);

export const updateGitHubBody = z.object({
  isActive: z.boolean().optional().openapi({
    description:
      "Whether the integration syncs. `false` pauses syncing without removing the link. Omit to keep the current value.",
    example: true,
  }),
  commentTaskLinkOnGitHubIssue: z.boolean().optional().openapi({
    description:
      "Whether to comment a link back to the task on the linked GitHub issue. Omit to keep the current value.",
    example: true,
  }),
});

export const repositoryPageQuery = z.object({
  installationPage: z
    .string()
    .regex(/^[1-9][0-9]{0,5}$/)
    .default("1")
    .transform(Number)
    .openapi({
      description:
        "1-based index of the GitHub App installation to read, one installation per page. Use the value from `nextPage` to continue. Defaults to 1.",
      example: "1",
    }),
  repositoryPage: z
    .string()
    .regex(/^[1-9][0-9]{0,5}$/)
    .default("1")
    .transform(Number)
    .openapi({
      description:
        "1-based page of repositories within the installation. Without `search`, a page holds up to 20 repositories; with `search`, up to 100. Use the value from `nextPage` to continue. Defaults to 1.",
      example: "1",
    }),
  search: z.string().trim().max(100).optional().openapi({
    description:
      "Case-insensitive match on the repository full name or description. When set, one request scans up to 10 pages of 100 repositories across installations and returns every match it finds, with `nextPage` set to resume the scan.",
  }),
});

export const importGitHubBody = z.object({
  projectId: z.string().min(1).max(128).openapi({
    description: "ID of the project whose linked repository to import from.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
  runId: z.string().min(1).max(128).optional().openapi({
    description:
      "ID of the import run to continue, from a previous response. Omit to resume the unfinished run or start a new one when the last run completed. A run ID that does not match the saved run returns 409.",
    example: "h7i3jtaehpaixygugf24uy51",
  }),
});
