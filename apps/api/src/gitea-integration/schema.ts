import { z } from "../openapi";

const giteaCredentials = {
  projectId: z.string().min(1).openapi({
    description:
      "ID of the project the Gitea repository is being linked to. Used to check workspace access.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
  baseUrl: z.url().openapi({
    description:
      "Root URL of the Gitea instance, such as https://gitea.example.com. Must use http or https and must not contain credentials, a query or a fragment.",
    example: "https://gitea.example.com",
  }),
  accessToken: z.string().min(1).openapi({
    description:
      "Gitea personal access token used for this request only. It is not stored.",
    example: "example-gitea-access-token",
  }),
};

export const listGiteaRepositoriesBody = z.object(giteaCredentials);

export const verifyGiteaBody = z.object({
  ...giteaCredentials,
  accessToken: z.string().min(1).optional().openapi({
    description:
      "Omit to verify with this project's saved token. The base URL must match the saved integration.",
    example: "example-gitea-access-token",
  }),
  repositoryOwner: z.string().min(1).openapi({
    description:
      "Login of the Gitea user or organization that owns the repository.",
    example: "acme",
  }),
  repositoryName: z.string().min(1).openapi({
    description: "Name of the Gitea repository without the owner.",
    example: "website",
  }),
});

export const createGiteaBody = z.object({
  baseUrl: z.string().min(1).openapi({
    description:
      "Root URL of the Gitea instance, such as https://gitea.example.com. Must use http or https and must not contain credentials, a query or a fragment.",
    example: "https://gitea.example.com",
  }),
  accessToken: z.string().optional().openapi({
    description:
      "Gitea personal access token to store for the integration. Omit to keep the token already stored for this project; that is only allowed when the base URL is unchanged.",
    example: "example-gitea-access-token",
  }),
  repositoryOwner: z.string().min(1).openapi({
    description:
      "Login of the Gitea user or organization that owns the repository.",
    example: "acme",
  }),
  repositoryName: z.string().min(1).openapi({
    description: "Name of the Gitea repository without the owner.",
    example: "website",
  }),
});

export const updateGiteaBody = z.object({
  isActive: z.boolean().optional().openapi({
    description:
      "Whether the integration syncs. `false` pauses syncing without removing the link. Omit to keep the current value.",
    example: true,
  }),
  commentTaskLinkOnGiteaIssue: z.boolean().optional().openapi({
    description:
      "Whether to comment a link back to the task on the linked Gitea issue. Omit to keep the current value.",
    example: true,
  }),
});
