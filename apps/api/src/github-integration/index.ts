import { brandText } from "@kaneo/branding";
import { and, eq } from "drizzle-orm";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { publishEvent } from "../events";
import { accountTable, integrationTable } from "../database/schema";
import { scopeToProjectFromBody } from "../integrations/middleware";
import { projectIdParam } from "../integrations/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import {
  type GitHubConfig,
  validateGitHubConfig,
} from "../plugins/github/config";
import { handleGitHubWebhook } from "../plugins/github/webhook-handler";
import { isGithubSsoConfigured } from "../utils/github-sso-env";
import { requireUserSession } from "../utils/require-user-session";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createGithubIntegration from "./controllers/create-github-integration";
import deleteGithubIntegration from "./controllers/delete-github-integration";
import getGithubIntegration from "./controllers/get-github-integration";
import { importIssues } from "./controllers/import-issues";
import listUserRepositories from "./controllers/list-user-repositories";
import verifyGithubInstallation from "./controllers/verify-github-installation";
import { verifyRepositoryOwner } from "./controllers/verify-repository-owner";
import {
  createdGithubIntegrationSchema,
  deleteResultSchema,
  githubAppInfoSchema,
  githubIntegrationSchema,
  githubRepositoryListSchema,
  importResultSchema,
  verificationResultSchema,
} from "./response";
import {
  createGitHubBody,
  importGitHubBody,
  repositoryPageQuery,
  updateGitHubBody,
  verifyGitHubBody,
} from "./schema";

const manageAccess = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];

const getAppInfoRoute = createRoute({
  method: "get",
  operationId: "getGitHubAppInfo",
  path: "/app-info",
  tags: ["GitHub"],
  summary: "Get GitHub app info",
  description:
    "Returns the GitHub App this server is configured with, so the client can build an install link, and whether the caller has linked a GitHub account and can link one. Available to any authenticated caller; no workspace permission is needed.",
  responses: {
    200: jsonResponse(
      "The configured GitHub App and the caller's GitHub account status",
      githubAppInfoSchema,
    ),
  },
});

const listRepositoriesRoute = createRoute({
  method: "get",
  operationId: "listGitHubRepositories",
  path: "/repositories/{projectId}",
  tags: ["GitHub"],
  summary: "List GitHub repositories",
  description:
    "Lists the repositories reachable through the installed GitHub App that the caller administers, for picking one to link. Only repositories where the caller's linked GitHub account has admin permission are returned. Without `search`, each request reads one page of up to 20 repositories from one installation. With `search`, the server filters by name and description before checking access and keeps scanning later pages and installations until it has at least 20 matches or has read 10 pages of 100. Follow `nextPage` until it is null to see every repository. Requires a user session (API keys are refused), a linked GitHub account, and the `workspace:manage_settings` workspace permission.",
  middleware: [requireUserSession, ...manageAccess],
  request: { params: projectIdParam, query: repositoryPageQuery },
  responses: {
    200: jsonResponse(
      "Repositories reachable through the installed App",
      githubRepositoryListSchema,
    ),
    403: errorResponse(
      "No access to the project, missing `workspace:manage_settings`, called with an API key instead of a user session, no linked GitHub account, or the GitHub identity could not be verified",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});

const verifyRoute = createRoute({
  method: "post",
  operationId: "verifyGitHubInstallation",
  path: "/verify",
  tags: ["GitHub"],
  summary: "Verify GitHub installation",
  description: brandText(
    "Checks that the GitHub App is installed on a repository and holds the permissions Kaneo needs (`issues` with write access). Installation and permission problems are reported in a 200 body with links to fix them, so the client can guide the user. The caller's linked GitHub account must have admin permission on the repository first; otherwise the request fails with 403 without revealing whether the repository exists. Makes no changes. Requires a user session (API keys are refused) and the `workspace:manage_settings` workspace permission on the project's workspace.",
  ),
  middleware: [
    requireUserSession,
    scopeToProjectFromBody,
    requireWorkspacePermission({ workspace: ["manage_settings"] }),
  ],
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: verifyGitHubBody } },
    },
  },
  responses: {
    200: jsonResponse("Verification result", verificationResultSchema),
    400: errorResponse(
      "Invalid body, or `projectId` is missing (`projectId is required`)",
    ),
    403: errorResponse(
      "No access to the project, missing `workspace:manage_settings`, called with an API key instead of a user session, no linked GitHub account, or the caller is not an admin of the repository",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});

const getIntegrationRoute = createRoute({
  method: "get",
  operationId: "getGitHubIntegration",
  path: "/project/{projectId}",
  tags: ["GitHub"],
  summary: "Get GitHub integration",
  description:
    "Returns the GitHub integration for a project, or null when none is configured. Includes the progress of the latest issue import for the linked repository when one exists. Requires the `project:read` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "GitHub integration details, or null",
      githubIntegrationSchema.nullable(),
    ),
    403: errorResponse(
      "No access to the project, or missing project:read permission",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});

const createIntegrationRoute = createRoute({
  method: "post",
  operationId: "createGitHubIntegration",
  path: "/project/{projectId}",
  tags: ["GitHub"],
  summary: "Create GitHub integration",
  description:
    "Links a project to a GitHub repository and activates the integration. The caller's linked GitHub account must have admin permission on the repository, and the GitHub App must be installed on it. Linking the same repository again re-verifies it and keeps the existing settings. Disconnect first to switch repositories; existing issue and pull request links cannot be reused for another repository. Publishes an `integration.sync_rules_changed` event. Requires a user session (API keys are refused) and the `workspace:manage_settings` workspace permission.",
  middleware: [requireUserSession, ...manageAccess],
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createGitHubBody } },
    },
  },
  responses: {
    200: jsonResponse("The stored integration", createdGithubIntegrationSchema),
    409: errorResponse(
      "A different repository is already linked (disconnect it first), or the integration changed during the request (refresh and retry)",
    ),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, missing `workspace:manage_settings`, called with an API key instead of a user session, no linked GitHub account, or repository admin permission and an installed App could not be verified",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});

const updateIntegrationRoute = createRoute({
  method: "patch",
  operationId: "updateGitHubIntegration",
  path: "/project/{projectId}",
  tags: ["GitHub"],
  summary: "Update GitHub integration",
  description:
    "Updates the GitHub integration's settings. Omitted fields keep their current value. The update only applies if the stored settings did not change during the request. Publishes a `project.updated` event, and an `integration.sync_rules_changed` event when the integration is reactivated. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateGitHubBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "The updated integration",
      githubIntegrationSchema.nullable(),
    ),
    409: errorResponse(
      "The integration changed during the request; refresh before updating",
    ),
    400: errorResponse(
      "Invalid body, or the resulting settings failed validation",
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no GitHub integration",
    ),
  },
});

const deleteIntegrationRoute = createRoute({
  method: "delete",
  operationId: "deleteGitHubIntegration",
  path: "/project/{projectId}",
  tags: ["GitHub"],
  summary: "Delete GitHub integration",
  description:
    "Unlinks a project from its GitHub repository by deleting the integration. Syncing stops; nothing is changed on GitHub. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("The integration was removed", deleteResultSchema),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no GitHub integration",
    ),
  },
});

const importIssuesRoute = createRoute({
  method: "post",
  operationId: "importGitHubIssues",
  path: "/import-issues",
  tags: ["GitHub"],
  summary: "Import GitHub issues",
  description:
    "Imports the linked repository's open issues as tasks, with their labels and comments, and links open pull requests to tasks, in bounded steps of up to four GitHub pages per request. Issues are read oldest first, and existing linked tasks are updated instead of duplicated. Issues, comments and pull requests created after the run started are not included. Continue 202 responses with the returned runId until 200; the same runId safely retries completion. Progress is saved after each page. New calls without runId resume an unfinished import or start a new one after completion. Publishes `task.updated`, `task.labels_updated`, `comment.updated` and `project.updated` events for the changes on each page. When too many imports are already running, the server answers 429 with `Retry-After: 1`. The integration must be active and verified. Requires the `task:create` and `task:update` workspace permissions and access to the project.",
  middleware: [
    scopeToProjectFromBody,
    requireWorkspacePermission({ task: ["create", "update"] }),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: importGitHubBody } },
    },
  },
  responses: {
    200: jsonResponse("Completed import summary", importResultSchema),
    202: jsonResponse(
      "Saved import progress; continue with runId",
      importResultSchema,
    ),
    409: errorResponse(
      "Integration or import changed, or an imported label is being deleted; retry after resolving the conflict",
    ),
    429: errorResponse("Import busy; retry after one second"),
    502: errorResponse(
      "GitHub could not be reached, rate-limited the import, or returned an invalid page; progress is saved and a retry resumes it",
    ),
    400: errorResponse(
      "`projectId` is missing, or the integration is inactive, has an invalid configuration, or must be reconnected by a repository administrator",
    ),
    403: errorResponse(
      "No access to the project, or missing task:create or task:update permission",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no GitHub integration",
    ),
  },
});

const githubIntegration = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(getAppInfoRoute, async (c) => {
    const account = await db.query.accountTable.findFirst({
      where: and(
        eq(accountTable.userId, c.get("userId")),
        eq(accountTable.providerId, "github"),
      ),
      columns: { id: true },
    });
    return c.json(
      {
        appName: process.env.GITHUB_APP_NAME || null,
        accountConnected: Boolean(account),
        accountLinkingAvailable: isGithubSsoConfigured(),
      },
      200,
    );
  })
  .openapi(listRepositoriesRoute, async (c) => {
    const { search, ...page } = c.req.valid("query");
    const repositories = await listUserRepositories(
      c.get("userId"),
      page,
      search || undefined,
    );
    return c.json(repositories, 200);
  })
  .openapi(verifyRoute, async (c) => {
    const { repositoryOwner, repositoryName } = c.req.valid("json");

    await verifyRepositoryOwner(
      c.get("userId"),
      repositoryOwner,
      repositoryName,
    );
    const verification = await verifyGithubInstallation({
      repositoryOwner,
      repositoryName,
    });

    return c.json(verification, 200);
  })
  .openapi(getIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const integration = await getGithubIntegration(projectId);
    return c.json(integration, 200);
  })
  .openapi(createIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const { repositoryOwner, repositoryName } = c.req.valid("json");

    const integration = await createGithubIntegration({
      userId: c.get("userId"),
      projectId,
      repositoryOwner,
      repositoryName,
    });

    if (integration)
      await publishEvent("integration.sync_rules_changed", {
        projectId,
        integrationId: integration.id,
      });
    return c.json(integration, 200);
  })
  .openapi(updateIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const body = c.req.valid("json");

    const row = await db.query.integrationTable.findFirst({
      where: and(
        eq(integrationTable.projectId, projectId),
        eq(integrationTable.type, "github"),
      ),
    });

    if (!row) {
      throw new HTTPException(404, { message: "Integration not found" });
    }

    let config: GitHubConfig;
    try {
      config = JSON.parse(row.config) as GitHubConfig;
    } catch {
      throw new HTTPException(500, { message: "Invalid integration config" });
    }

    if (body.commentTaskLinkOnGitHubIssue !== undefined) {
      config = {
        ...config,
        commentTaskLinkOnGitHubIssue: body.commentTaskLinkOnGitHubIssue,
      };
    }

    const validation = await validateGitHubConfig(config);
    if (!validation.valid) {
      throw new HTTPException(400, {
        message: validation.errors?.join(", ") ?? "Invalid config",
      });
    }

    const [saved] = await db
      .update(integrationTable)
      .set({
        config: JSON.stringify(config),
        isActive:
          body.isActive !== undefined ? body.isActive : (row.isActive ?? true),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(integrationTable.id, row.id),
          eq(integrationTable.config, row.config),
        ),
      )
      .returning({ id: integrationTable.id });
    if (!saved)
      throw new HTTPException(409, {
        message: "GitHub integration changed; refresh before updating",
      });

    const updated = await getGithubIntegration(projectId);
    if (body.isActive === true && !row.isActive)
      await publishEvent("integration.sync_rules_changed", {
        projectId,
        integrationId: row.id,
      });
    await publishEvent("project.updated", { projectId, linksChanged: true });
    return c.json(updated, 200);
  })
  .openapi(deleteIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const result = await deleteGithubIntegration(projectId);
    return c.json(result, 200);
  })
  .openapi(importIssuesRoute, async (c) => {
    const { projectId, runId } = c.req.valid("json");
    const result = await importIssues(projectId, runId);
    return result.pending ? c.json(result, 202) : c.json(result, 200);
  });

export async function handleGithubWebhookRoute(c: Context) {
  const arrayBuffer = await c.req.arrayBuffer();
  const body = Buffer.from(arrayBuffer).toString("utf8");

  const signature = c.req.header("x-hub-signature-256");
  if (!signature) {
    return c.json({ error: "Missing signature" }, 400);
  }

  const eventName = c.req.header("x-github-event");
  if (!eventName) {
    return c.json({ error: "Missing event name" }, 400);
  }

  const deliveryId = c.req.header("x-github-delivery") || "";

  const result = await handleGitHubWebhook(
    body,
    signature,
    eventName,
    deliveryId,
  );

  if (!result.success) {
    return c.json({ error: result.error }, 400);
  }

  return c.json({ status: "success" });
}

export default githubIntegration;
