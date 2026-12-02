// OpenAPI route definitions (request schemas, responses and descriptions) for the Gitea integration.
import { brandText } from "@kaneo/branding";
import { scopeToProjectFromBody } from "../integrations/middleware";
import { projectIdBody, projectIdParam } from "../integrations/schema";
import { createRoute, errorResponse, jsonResponse } from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import {
  giteaDeleteResultSchema,
  giteaImportResultSchema,
  giteaIntegrationSchema,
  giteaRepositoryListSchema,
  giteaVerificationResultSchema,
} from "./response";
import {
  createGiteaBody,
  listGiteaRepositoriesBody,
  updateGiteaBody,
  verifyGiteaBody,
} from "./schema";

const manageAccess = [
  workspaceAccess.fromProject("projectId"),
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];

export const listRepositoriesRoute = createRoute({
  method: "post",
  operationId: "listGiteaRepositories",
  path: "/repositories",
  tags: ["Gitea"],
  summary: "List Gitea repositories",
  description:
    "Lists the repositories a Gitea token's user can reach, for picking one to link. Reads up to 50 pages of 50 repositories. Sent as a POST because the token travels in the body rather than the URL; the token is not stored. Requires the `workspace:manage_settings` workspace permission on the workspace of the project in `projectId`.",
  middleware: manageAccess,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: listGiteaRepositoriesBody } },
    },
  },
  responses: {
    200: jsonResponse("Accessible repositories", giteaRepositoryListSchema),
    400: errorResponse(
      "Invalid body, or Gitea rejected the token or could not be reached",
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
  operationId: "verifyGiteaAccess",
  path: "/verify",
  tags: ["Gitea"],
  summary: "Verify Gitea access",
  description: brandText(
    "Checks that the base URL is a Gitea instance and that the token can reach the repository with the permissions Kaneo needs (push or admin access). A URL that is not Gitea, a redirect, a missing repository, or insufficient permissions are reported in a 200 body; a token Gitea rejects and other upstream errors return an error status. Omit accessToken to use the saved token for the unchanged base URL. Makes no changes. Requires the `workspace:manage_settings` workspace permission on the workspace of the project in `projectId`.",
  ),
  middleware: manageAccess,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: verifyGiteaBody } },
    },
  },
  responses: {
    200: jsonResponse("Verification result", giteaVerificationResultSchema),
    401: errorResponse(brandText("Kaneo authentication required")),
    500: errorResponse(
      "Gitea verification failed with an unexpected upstream error",
    ),
    400: errorResponse(
      "Invalid body or base URL, Gitea rejected the token, no token was sent and none is saved for this base URL, or the saved configuration is invalid",
    ),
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
  operationId: "getGiteaIntegration",
  path: "/project/{projectId}",
  tags: ["Gitea"],
  summary: "Get Gitea integration",
  description:
    "Returns the Gitea integration for a project, or null when none is configured. The webhook secret is filled in only for callers with `workspace:manage_settings`; other callers get an empty string. Requires the `project:read` workspace permission and access to the project.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse(
      "Gitea integration details, or null",
      giteaIntegrationSchema.nullable(),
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
  operationId: "createGiteaIntegration",
  path: "/project/{projectId}",
  tags: ["Gitea"],
  summary: "Create Gitea integration",
  description:
    "Links a project to a Gitea repository and activates the integration, or reconnects an existing link. The token is checked against Gitea and must be able to read the repository; Gitea errors are returned with Gitea's status code. A repository already linked to another active project returns 409. A webhook secret is generated on first connect; add the webhook in Gitea afterwards using the returned `webhookUrl` and `webhookSecret`. Reconnecting keeps the webhook secret and sync rules but resets the other settings to their defaults. Use the verify route first to confirm the token really reaches the repository. Publishes an `integration.sync_rules_changed` event. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createGiteaBody } },
    },
  },
  responses: {
    200: jsonResponse("The stored integration", giteaIntegrationSchema),
    400: errorResponse(
      "Invalid body or base URL, no token was sent and none is saved for this base URL, or the resulting settings failed validation",
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, or the caller is not a member of its workspace",
    ),
  },
});

export const updateIntegrationRoute = createRoute({
  method: "patch",
  operationId: "updateGiteaIntegration",
  path: "/project/{projectId}",
  tags: ["Gitea"],
  summary: "Update Gitea integration",
  description:
    "Updates the Gitea integration's settings. Omitted fields keep their current value. The update only applies if the stored settings did not change during the request. Publishes a `project.updated` event, and an `integration.sync_rules_changed` event when the integration is reactivated. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateGiteaBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated integration", giteaIntegrationSchema),
    400: errorResponse(
      "Invalid body, or the resulting settings failed validation",
    ),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no Gitea integration",
    ),
    409: errorResponse("Integration changed; refresh before updating settings"),
  },
});

export const deleteIntegrationRoute = createRoute({
  method: "delete",
  operationId: "deleteGiteaIntegration",
  path: "/project/{projectId}",
  tags: ["Gitea"],
  summary: "Delete Gitea integration",
  description:
    "Unlinks a project from its Gitea repository by deleting the integration, including its stored token and webhook secret. The webhook in Gitea is not removed; delete it there separately. Requires the `workspace:manage_settings` workspace permission.",
  middleware: manageAccess,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("The integration was removed", giteaDeleteResultSchema),
    403: errorResponse(
      "No access to the project, or missing workspace:manage_settings",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no Gitea integration",
    ),
  },
});

export const importIssuesRoute = createRoute({
  method: "post",
  operationId: "importGiteaIssues",
  path: "/import-issues",
  tags: ["Gitea"],
  summary: "Import Gitea issues",
  description:
    "Imports the linked repository's open issues as tasks, with their labels and comments, and links open pull requests to the tasks their head branch names. Issues that already have a task are refreshed rather than duplicated, and issues the sync rules exclude are skipped. Runs to completion in one request, reading pages of 100 until a short page; a failed page or item is reported in `errors` instead of failing the request. Publishes `task.created`, `task.updated`, `task.labels_updated` and `comment.updated` events. The integration must be active. Requires the `task:create` and `task:update` workspace permissions and access to the project.",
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
    200: jsonResponse("Import summary", giteaImportResultSchema),
    400: errorResponse(
      "`projectId` is missing, or the integration is inactive, has an invalid configuration, or has no access token or base URL",
    ),
    403: errorResponse(
      "No access to the project, or missing task:create or task:update permission",
    ),
    404: errorResponse(
      "Project not found, the caller is not a member of its workspace, or the project has no Gitea integration",
    ),
  },
});
