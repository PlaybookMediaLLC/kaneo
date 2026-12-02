import { z } from "../openapi";

const tokenType = z.enum(["private", "bearer"]).optional().openapi({
  description:
    "`private` sends the token in PRIVATE-TOKEN, which is what personal, project and group access tokens expect. `bearer` sends it in Authorization, for an OAuth2 token you already hold. Defaults to `private`.",
  example: "private",
});

const gitlabCredentials = {
  projectId: z.string().min(1).openapi({
    description:
      "ID of the project the GitLab project is being linked to. Used to check workspace access.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
  baseUrl: z.url().openapi({
    description:
      "Root URL of the GitLab instance, such as https://gitlab.example.com. Trailing slashes are removed. It must not contain a query, fragment or credentials, and plain http is refused unless the server allows private network destinations.",
    example: "https://gitlab.example.com",
  }),
  accessToken: z.string().min(1).openapi({
    description:
      "GitLab access token used for this request only. It is not stored.",
    example: "example-gitlab-access-token",
  }),
  tokenType,
};

export const listGitlabProjectsBody = z.object(gitlabCredentials);

export const verifyGitlabBody = z.object({
  ...gitlabCredentials,
  projectPath: z.string().min(1).openapi({
    description:
      "Full path of the GitLab project, including any nested groups, for example acme/platform/web.",
    example: "acme/platform/web",
  }),
});

export const createGitlabBody = z.object({
  baseUrl: z.url().openapi({
    description:
      "Root URL of the GitLab instance, such as https://gitlab.example.com. Trailing slashes are removed. It must not contain a query, fragment or credentials, and plain http is refused unless the server allows private network destinations.",
    example: "https://gitlab.example.com",
  }),
  accessToken: z.string().optional().openapi({
    description:
      "Omit to keep the stored token only when the GitLab base URL is unchanged. A changed URL requires a new token.",
    example: "example-gitlab-access-token",
  }),
  tokenType,
  projectPath: z.string().min(1).openapi({
    description:
      "Full path of the GitLab project to link, including any nested groups. Must include a namespace and no `.` or `..` segments.",
    example: "acme/platform/web",
  }),
});

export const updateGitlabBody = z.object({
  isActive: z.boolean().optional().openapi({
    description:
      "Whether the integration syncs. `false` pauses syncing without removing the link. Omit to keep the current value.",
    example: true,
  }),
  commentTaskLinkOnGitlabIssue: z.boolean().optional().openapi({
    description:
      "Whether to comment a link back to the task on each issue opened in GitLab. Omit to keep the current value.",
    example: true,
  }),
});
