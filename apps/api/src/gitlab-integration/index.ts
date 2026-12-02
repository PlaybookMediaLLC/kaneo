import { brandText } from "@kaneo/branding";
import { and, eq } from "drizzle-orm";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { publishEvent } from "../events";
import { integrationTable } from "../database/schema";
import { scopeToProjectFromBody } from "../integrations/middleware";
import { projectIdBody, projectIdParam } from "../integrations/schema";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import {
  type GitlabConfig,
  validateGitlabConfig,
} from "../plugins/gitlab/config";
import { tokenTypeOf } from "../plugins/gitlab/utils/gitlab-api";
import { handleGitlabWebhookRequest } from "../plugins/gitlab/webhook-handler";
import {
  hasWorkspacePermission,
  requireWorkspacePermission,
} from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createGitlabIntegration from "./controllers/create-gitlab-integration";
import deleteGitlabIntegration from "./controllers/delete-gitlab-integration";
import getGitlabIntegration from "./controllers/get-gitlab-integration";
import { importGitlabIssues } from "./controllers/import-gitlab-issues";
import listGitlabProjects from "./controllers/list-gitlab-projects";
import verifyGitlabAccess from "./controllers/verify-gitlab-access";
import {
  gitlabDeleteResultSchema,
  gitlabImportResultSchema,
  gitlabIntegrationSchema,
  gitlabProjectListSchema,
  gitlabVerificationResultSchema,
} from "./response";
import {
  createGitlabBody,
  listGitlabProjectsBody,
  updateGitlabBody,
  verifyGitlabBody,
} from "./schema";

const manageAccess = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];

const listProjectsRoute = createRoute({
  method: "post",
  operationId: "listGitlabProjects",
  path: "/projects",
  tags: ["GitLab"],
  summary: "List GitLab projects",
  description:
    "Lists the projects a GitLab token is a member of, most recently active first, for picking one to link. Reads up to 50 pages of 50 projects. Sent as a POST because the token travels in the body rather than the URL; the token is not stored. Requires the `workspace:manage_settings` workspace permission on the workspace of the project in `projectId`.",
  middleware: manageAccess,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: listGitlabProjectsBody } },
    },
  },
  responses: {
    200: jsonResponse("Accessible projects", gitlabProjectListSchema),
    400: errorResponse("Invalid body, or an invalid GitLab base URL"),
    401: errorResponse(
      "GitLab rejected the token, or the instance is unreachable",
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});

const verifyRoute = createRoute({
  method: "post",
  operationId: "verifyGitlabAccess",
  path: "/verify",
  tags: ["GitLab"],
  summary: "Verify GitLab access",
  description: brandText(
    "Checks that the base URL is a GitLab instance and that the token can reach the project with the permissions Kaneo needs (the Developer role or higher). A URL that is not GitLab, a redirect, a missing project, or insufficient permissions are reported in a 200 body so the form can explain them; a token GitLab rejects outright is a 401. Makes no changes and does not store the token. Requires the `workspace:manage_settings` workspace permission on the workspace of the project in `projectId`.",
  ),
  middleware: manageAccess,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: verifyGitlabBody } },
    },
  },
  responses: {
    200: jsonResponse("Verification result", gitlabVerificationResultSchema),
    400: errorResponse(
      "Invalid body, an invalid GitLab base URL, or a project path without a namespace",
    ),
    401: errorResponse("GitLab rejected the token"),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});

const getIntegrationRoute = createRoute({
  method: "get",
  operationId: "getGitlabIntegration",
  path: "/project/{projectId}",
  tags: ["GitLab"],
  summary: "Get GitLab integration",
  description:
    "Returns the GitLab integration for a project, or null when none is configured. The masked access token and the webhook secret are filled in only for callers with `workspace:manage_settings`; other callers get empty strings. Requires the `project:read` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "GitLab integration details, or null",
      gitlabIntegrationSchema.nullable(),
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
  operationId: "createGitlabIntegration",
  path: "/project/{projectId}",
  tags: ["GitLab"],
  summary: "Create GitLab integration",
  description: brandText(
    "Links a project to a GitLab project and activates the integration, or reconnects an existing link. The token is checked against GitLab and must be able to read the project; GitLab errors are returned with GitLab's status code. Kaneo generates the secret GitLab must send with each webhook; add the webhook in GitLab afterwards using the returned `webhookUrl` and `webhookSecret`. Reconnecting keeps the webhook secret and the existing settings. Use the verify route first to confirm the token really reaches the project. Publishes an `integration.sync_rules_changed` event. Requires the `workspace:manage_settings` workspace permission.",
  ),
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createGitlabBody } },
    },
  },
  responses: {
    200: jsonResponse("The stored integration", gitlabIntegrationSchema),
    400: errorResponse(
      "Invalid body, base URL or project path, no access token, or a new token is required because the GitLab URL changed",
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    409: errorResponse(
      brandText(
        "That GitLab project is already linked to another active Kaneo project, or the integration changed during the request",
      ),
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});

const updateIntegrationRoute = createRoute({
  method: "patch",
  operationId: "updateGitlabIntegration",
  path: "/project/{projectId}",
  tags: ["GitLab"],
  summary: "Update GitLab integration",
  description:
    "Updates the GitLab integration's settings. Omitted fields keep their current value. The update only applies if the stored settings did not change during the request. Publishes a `project.updated` event, and an `integration.sync_rules_changed` event when the integration is reactivated. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateGitlabBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated integration", gitlabIntegrationSchema),
    400: errorResponse(
      "Invalid body, or the resulting settings failed validation",
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no GitLab integration",
    ),
    409: errorResponse("Integration changed; refresh before updating settings"),
  },
});

const deleteIntegrationRoute = createRoute({
  method: "delete",
  operationId: "deleteGitlabIntegration",
  path: "/project/{projectId}",
  tags: ["GitLab"],
  summary: "Delete GitLab integration",
  description:
    "Unlinks a project from its GitLab project by deleting the integration, including its stored token and webhook secret. The webhook in GitLab is not removed; delete it there separately. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("The integration was removed", gitlabDeleteResultSchema),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no GitLab integration",
    ),
  },
});

const importIssuesRoute = createRoute({
  method: "post",
  operationId: "importGitlabIssues",
  path: "/import-issues",
  tags: ["GitLab"],
  summary: "Import GitLab issues",
  description:
    "Imports the linked project's open issues as tasks, oldest first, with their labels and comments, and links open merge requests to the tasks their source branch names. Issues that already have a task are refreshed rather than duplicated. Confidential issues and issues the sync rules exclude are skipped. Runs to completion in one request, reading up to 50 pages of 100 issues and 50 pages of 100 merge requests; a failed page or item is reported in `errors` instead of failing the request. Publishes `task.created`, `task.updated`, `task.labels_updated` and `comment.updated` events. The integration must be active. Requires the `task:create` and `task:update` workspace permissions and access to the project.",
  middleware: [
    scopeToProjectFromBody,
    requireWorkspacePermission({ task: ["create", "update"] }),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: projectIdBody } },
    },
  },
  responses: {
    200: jsonResponse("Import summary", gitlabImportResultSchema),
    400: errorResponse(
      "`projectId` is missing, or the integration is inactive, has an invalid configuration, or has no access token or base URL",
    ),
    403: errorResponse(
      "No access to the project, or missing task:create or task:update permission",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no GitLab integration",
    ),
  },
});

const gitlabIntegration = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(listProjectsRoute, async (c) => {
    const { baseUrl, accessToken, tokenType } = c.req.valid("json");
    const result = await listGitlabProjects({
      baseUrl,
      accessToken,
      tokenType: tokenTypeOf({ tokenType }),
    });
    return c.json(result, 200);
  })
  .openapi(verifyRoute, async (c) => {
    const body = c.req.valid("json");
    const result = await verifyGitlabAccess({
      ...body,
      tokenType: tokenTypeOf(body),
    });
    return c.json(result, 200);
  })
  .openapi(getIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const includeSecrets = await hasWorkspacePermission(c, {
      workspace: ["manage_settings"],
    });
    const integration = await getGitlabIntegration(projectId, includeSecrets);
    if (!integration) {
      return c.json(null, 200);
    }
    return c.json(integration, 200);
  })
  .openapi(createIntegrationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const body = c.req.valid("json");
    await createGitlabIntegration({
      projectId,
      baseUrl: body.baseUrl,
      accessToken: body.accessToken,
      tokenType: tokenTypeOf(body),
      projectPath: body.projectPath,
    });
    const integration = await getGitlabIntegration(projectId, true);
    if (!integration) {
      throw new HTTPException(500, { message: "Failed to load integration" });
    }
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
        eq(integrationTable.type, "gitlab"),
      ),
    });

    if (!row) {
      throw new HTTPException(404, { message: "Integration not found" });
    }

    let config: GitlabConfig;
    try {
      config = JSON.parse(row.config) as GitlabConfig;
    } catch {
      throw new HTTPException(500, { message: "Invalid integration config" });
    }

    if (body.commentTaskLinkOnGitlabIssue !== undefined) {
      config = {
        ...config,
        commentTaskLinkOnGitlabIssue: body.commentTaskLinkOnGitlabIssue,
      };
    }

    const validation = await validateGitlabConfig(config);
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
        message: "Integration changed; refresh before updating settings",
      });

    const updated = await getGitlabIntegration(projectId, true);
    if (!updated) {
      throw new HTTPException(500, { message: "Failed to load integration" });
    }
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
    const result = await deleteGitlabIntegration(projectId);
    return c.json(result, 200);
  })
  .openapi(importIssuesRoute, async (c) => {
    const { projectId } = c.req.valid("json");
    const result = await importGitlabIssues(projectId);
    return c.json(result, 200);
  });

export async function handleGitlabWebhookRoute(c: Context) {
  const integrationId = c.req.param("integrationId");
  if (!integrationId) {
    return c.json({ error: "Missing integration id" }, 400);
  }

  const arrayBuffer = await c.req.arrayBuffer();
  const body = Buffer.from(arrayBuffer).toString("utf8");

  const token =
    c.req.header("x-gitlab-token") || c.req.header("X-Gitlab-Token");

  const result = await handleGitlabWebhookRequest(integrationId, body, token);

  if (!result.success) {
    return c.json({ error: result.error }, result.status ?? 400);
  }

  return c.json({ status: "success" });
}

export default gitlabIntegration;
