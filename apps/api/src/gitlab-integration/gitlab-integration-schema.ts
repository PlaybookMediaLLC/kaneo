// OpenAPI route definitions (request schemas, responses and descriptions) for the GitLab integration.
import { brandText } from "@kaneo/branding";
import { scopeToProjectFromBody } from "../integrations/middleware";
import { projectIdBody, projectIdParam } from "../integrations/schema";
import { createRoute, errorResponse, jsonResponse } from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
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

export const listProjectsRoute = createRoute({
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

export const verifyRoute = createRoute({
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

export const getIntegrationRoute = createRoute({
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

export const createIntegrationRoute = createRoute({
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

export const updateIntegrationRoute = createRoute({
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

export const deleteIntegrationRoute = createRoute({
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

export const importIssuesRoute = createRoute({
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
