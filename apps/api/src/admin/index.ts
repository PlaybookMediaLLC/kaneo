import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireInstancePermission } from "./roles/require-instance-permission";
import { requireUserSession } from "../utils/require-user-session";
import { adminAuditRequest } from "./audit/admin-audit-request";
import addWorkspaceMember from "./controllers/add-workspace-member";
import archiveWorkspace from "./controllers/archive-workspace";
import deleteWorkspace from "./controllers/delete-workspace";
import getOverview from "./controllers/get-overview";
import { adminOverviewSchema } from "./overview/response";
import listAuditLog from "./controllers/list-audit-log";
import getSystemStatus from "./controllers/get-system-status";
import listUsers from "./controllers/list-users";
import listWorkspaceMembers from "./controllers/list-workspace-members";
import listWorkspaceRoles from "./controllers/list-workspace-roles";
import listWorkspaces from "./controllers/list-workspaces";
import removeWorkspaceMember from "./controllers/remove-workspace-member";
import sendAdminTestEmail from "./controllers/send-test-email";
import restoreWorkspace from "./controllers/restore-workspace";
import transferWorkspaceOwnership from "./controllers/transfer-workspace-ownership";
import updateWorkspaceMemberRole from "./controllers/update-workspace-member-role";
import adminRoleRoutes from "./role-routes";
import adminWebhookRoutes from "./webhook-routes";
import adminSettingsRoutes from "./settings-routes";
import adminProviderRoutes from "./provider-routes";
import { getUserAccess } from "./roles/get-instance-access";
import { instanceAccessSchema } from "./roles/schema";
import adminUserAccountRoutes from "./user-account-routes";
import adminUserRoutes from "./user-routes";
import {
  adminAuditLogSchema,
  adminDeletedWorkspaceSchema,
  adminUserListSchema,
  adminWorkspaceArchiveStateSchema,
  adminWorkspaceListSchema,
  adminWorkspaceMemberListSchema,
  adminWorkspaceRoleListSchema,
} from "./response";
import {
  addAdminWorkspaceMemberBody,
  adminWorkspaceMemberParam,
  adminWorkspaceParam,
  listAdminAuditLogQuery,
  listAdminUsersQuery,
  listAdminWorkspacesQuery,
  transferAdminWorkspaceOwnershipBody,
  updateAdminWorkspaceMemberRoleBody,
} from "./schema";
import {
  adminSystemStatusSchema,
  adminTestEmailResultSchema,
} from "./system/response";
import { adminUserSecurityRoutes } from "./user-security-routes";

const forbidden = errorResponse(
  "The caller lacks the required instance permission (code INSTANCE_PERMISSION_REQUIRED), or the request used an API key instead of a user session (code SESSION_REQUIRED)",
);
const workspaceNotFound = errorResponse("No workspace has this ID");

const getAccessRoute = createRoute({
  method: "get",
  operationId: "getAdminAccess",
  path: "/access",
  tags: ["Admin"],
  summary: "Get your instance permissions",
  description:
    "Returns the instance permissions the signed-in user's roles grant: every permission for the built-in `admin` role, the combined permissions of their custom roles, or an empty list for users with only the `user` role. Permissions are read from the stored role on each request. Needs a user session but no instance permission; API keys are rejected.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse(
      "The caller's instance permissions",
      instanceAccessSchema,
    ),
    403: errorResponse(
      "The request used an API key instead of a user session (code SESSION_REQUIRED)",
    ),
  },
});

const listUsersRoute = createRoute({
  method: "get",
  operationId: "listAdminUsers",
  path: "/users",
  tags: ["Admin"],
  summary: "List instance users",
  description:
    "Lists the user accounts on this instance one page at a time, newest account first, guests included. Optional filters narrow the list by a case-insensitive name or email search, account status, instance role and email verification, and `total` counts every match. Each user includes their linked sign-in methods and when one of their sessions was last refreshed. Requires the `users:read` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("users:read"),
  ] as const,
  request: { query: listAdminUsersQuery },
  responses: {
    200: jsonResponse("Users matching the search", adminUserListSchema),
    400: errorResponse(
      "Invalid query: a search longer than 200 characters, an unknown status or `emailVerified` value, a role longer than 64 characters, or a page or limit outside its range",
    ),
    403: forbidden,
  },
});

const listWorkspacesRoute = createRoute({
  method: "get",
  operationId: "listAdminWorkspaces",
  path: "/workspaces",
  tags: ["Admin"],
  summary: "List instance workspaces",
  description:
    "Lists the workspaces on this instance one page at a time, newest first, archived ones included, with their owners, member and project counts and archive state. An optional case-insensitive search matches the name or slug, and `total` counts every match. The administrator does not need to be a member. Requires the `workspaces:read` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:read"),
  ] as const,
  request: { query: listAdminWorkspacesQuery },
  responses: {
    200: jsonResponse(
      "Workspaces matching the search",
      adminWorkspaceListSchema,
    ),
    400: errorResponse(
      "Invalid query: a search longer than 200 characters, or a page or limit outside its range",
    ),
    403: forbidden,
  },
});

const listWorkspaceMembersRoute = createRoute({
  method: "get",
  operationId: "listAdminWorkspaceMembers",
  path: "/workspaces/{workspaceId}/members",
  tags: ["Admin"],
  summary: "List workspace members",
  description:
    "Lists every member of a workspace with their role, earliest to join first, whether or not the administrator belongs to it. Requires the `workspaces:read` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:read"),
  ] as const,
  request: { params: adminWorkspaceParam },
  responses: {
    200: jsonResponse("Workspace members", adminWorkspaceMemberListSchema),
    403: forbidden,
    404: workspaceNotFound,
  },
});

const listWorkspaceRolesRoute = createRoute({
  method: "get",
  operationId: "listAdminWorkspaceRoles",
  path: "/workspaces/{workspaceId}/roles",
  tags: ["Admin"],
  summary: "List assignable workspace roles",
  description:
    "Lists the roles an administrator can give members of a workspace: the built-in `viewer`, `collaborator`, `member` and `admin` roles, then the workspace's custom roles in alphabetical order. `owner` is not listed; ownership is changed with the ownership transfer instead. Requires the `workspaces:read` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:read"),
  ] as const,
  request: { params: adminWorkspaceParam },
  responses: {
    200: jsonResponse("Assignable role names", adminWorkspaceRoleListSchema),
    403: forbidden,
    404: workspaceNotFound,
  },
});

const addWorkspaceMemberRoute = createRoute({
  method: "post",
  operationId: "addAdminWorkspaceMember",
  path: "/workspaces/{workspaceId}/members",
  tags: ["Admin"],
  summary: "Add a user to a workspace",
  description:
    "Adds an existing user to a workspace with the given role and returns the updated member list. Project access left over from an earlier membership is cleared, so they start with access to every project. Publishes a `project_members.updated` event for the projects they can access, updates the seat count of an active team subscription, and records `workspace.member_added` in the audit log. Requires the `workspaces:manage` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:manage"),
  ] as const,
  request: {
    params: adminWorkspaceParam,
    body: {
      required: true,
      content: { "application/json": { schema: addAdminWorkspaceMemberBody } },
    },
  },
  responses: {
    200: jsonResponse(
      "Updated workspace members",
      adminWorkspaceMemberListSchema,
    ),
    400: errorResponse(
      "Invalid body, or a role that is not a built-in or custom role of the workspace, including `owner`",
    ),
    403: forbidden,
    404: errorResponse("No workspace or user has this ID"),
    409: errorResponse("The user is already a member of the workspace"),
  },
});

const updateWorkspaceMemberRoleRoute = createRoute({
  method: "put",
  operationId: "updateAdminWorkspaceMemberRole",
  path: "/workspaces/{workspaceId}/members/{userId}/role",
  tags: ["Admin"],
  summary: "Change a workspace member's role",
  description:
    "Changes a workspace member's role and returns the updated member list. Use the ownership transfer to make someone the owner; the only owner's role can't be changed. When the role actually changes, the member's open realtime connections are told to reload their permissions, the seat count of an active team subscription is updated, and `workspace.member_role_changed` is recorded in the audit log. Sending the current role changes nothing. Requires the `workspaces:manage` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:manage"),
  ] as const,
  request: {
    params: adminWorkspaceMemberParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: updateAdminWorkspaceMemberRoleBody },
      },
    },
  },
  responses: {
    200: jsonResponse(
      "Updated workspace members",
      adminWorkspaceMemberListSchema,
    ),
    400: errorResponse(
      "Invalid body, or a role that is not a built-in or custom role of the workspace, including `owner`",
    ),
    403: forbidden,
    404: errorResponse(
      "No workspace has this ID, or the user is not a member of it",
    ),
    409: errorResponse(
      "The member is the only owner; transfer ownership first",
    ),
  },
});

const removeWorkspaceMemberRoute = createRoute({
  method: "delete",
  operationId: "removeAdminWorkspaceMember",
  path: "/workspaces/{workspaceId}/members/{userId}",
  tags: ["Admin"],
  summary: "Remove a workspace member",
  description:
    "Removes a member from a workspace and returns the updated member list. Their account and their other memberships stay. The only owner can't be removed. Their project access in the workspace is cleared, a `project_members.updated` event is published, their open realtime connections to the workspace are closed unless they are an instance administrator, the seat count of an active team subscription is updated, and `workspace.member_removed` is recorded in the audit log. Requires the `workspaces:manage` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:manage"),
  ] as const,
  request: { params: adminWorkspaceMemberParam },
  responses: {
    200: jsonResponse(
      "Updated workspace members",
      adminWorkspaceMemberListSchema,
    ),
    403: forbidden,
    404: errorResponse(
      "No workspace has this ID, or the user is not a member of it",
    ),
    409: errorResponse(
      "The member is the only owner; transfer ownership first",
    ),
  },
});

const transferWorkspaceOwnershipRoute = createRoute({
  method: "put",
  operationId: "transferAdminWorkspaceOwnership",
  path: "/workspaces/{workspaceId}/owner",
  tags: ["Admin"],
  summary: "Transfer workspace ownership",
  description:
    "Makes an existing member the only owner of a workspace, for example when the previous owner has left, and returns the updated member list. Previous owners become admins, and the new owner's project restrictions are cleared. Publishes a `project_access.updated` event and records `workspace.owner_transferred` in the audit log. Requires the `workspaces:manage` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:manage"),
  ] as const,
  request: {
    params: adminWorkspaceParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: transferAdminWorkspaceOwnershipBody },
      },
    },
  },
  responses: {
    200: jsonResponse(
      "Updated workspace members",
      adminWorkspaceMemberListSchema,
    ),
    400: errorResponse("Invalid body, or the member is already the only owner"),
    403: forbidden,
    404: errorResponse(
      "No workspace has this ID, or the user is not a member of it",
    ),
  },
});

const archiveWorkspaceRoute = createRoute({
  method: "post",
  operationId: "archiveAdminWorkspace",
  path: "/workspaces/{workspaceId}/archive",
  tags: ["Admin"],
  summary: "Archive a workspace",
  description:
    "Archives a workspace: disables it without deleting anything. Its members, API keys, MCP clients, public links, calendar feeds, notifications, and integrations stop working, and requests for it return 403 with the code WORKSPACE_ARCHIVED. Open realtime connections to it are closed. Publishes a `workspace.archived` event and records `workspace.archived` in the audit log. Restore it to undo. Requires the `workspaces:archive` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:archive"),
  ] as const,
  request: { params: adminWorkspaceParam },
  responses: {
    200: jsonResponse(
      "The workspace's archive state",
      adminWorkspaceArchiveStateSchema,
    ),
    403: forbidden,
    404: workspaceNotFound,
    409: errorResponse(
      "The workspace is already archived (code WORKSPACE_ALREADY_ARCHIVED)",
    ),
  },
});

const restoreWorkspaceRoute = createRoute({
  method: "post",
  operationId: "restoreAdminWorkspace",
  path: "/workspaces/{workspaceId}/restore",
  tags: ["Admin"],
  summary: "Restore an archived workspace",
  description:
    "Restores an archived workspace so it is usable again, with all of its data, members, and integrations as they were. `archivedAt` in the response is null. Members' open clients are told the workspace is back, a `workspace.restored` event is published, and `workspace.restored` is recorded in the audit log. Requires the `workspaces:archive` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:archive"),
  ] as const,
  request: { params: adminWorkspaceParam },
  responses: {
    200: jsonResponse(
      "The workspace's archive state",
      adminWorkspaceArchiveStateSchema,
    ),
    403: forbidden,
    404: workspaceNotFound,
    409: errorResponse(
      "The workspace is not archived (code WORKSPACE_NOT_ARCHIVED)",
    ),
  },
});

const deleteWorkspaceRoute = createRoute({
  method: "delete",
  operationId: "deleteAdminWorkspace",
  path: "/workspaces/{workspaceId}",
  tags: ["Admin"],
  summary: "Delete a workspace",
  description:
    "Permanently deletes a workspace and everything in it, archived or not, the same way its owner can: projects, tasks, members, invitations and uploaded files go, and open realtime connections are closed. Uploaded files are removed in the background. The administrator does not need to be a member. Publishes a `workspace.deleted` event and records `workspace.deleted` in the audit log with the member and project counts. Requires the `workspaces:delete` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("workspaces:delete"),
  ] as const,
  request: { params: adminWorkspaceParam },
  responses: {
    200: jsonResponse("The deleted workspace", adminDeletedWorkspaceSchema),
    403: forbidden,
    404: workspaceNotFound,
    409: errorResponse(
      "The workspace still has an active subscription (code WORKSPACE_HAS_ACTIVE_SUBSCRIPTION)",
    ),
  },
});

const listAuditLogRoute = createRoute({
  method: "get",
  operationId: "listAdminAuditLog",
  path: "/audit-log",
  tags: ["Admin"],
  summary: "List the admin audit log",
  description:
    "Lists recorded administrative actions one page at a time, newest first. Optional filters match an exact action or a whole category, the acting user, the target type and ID, and the workspace; `total` counts every match. Entries never contain passwords, tokens, reset links, or API key values. Requires the `audit:read` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("audit:read"),
  ] as const,
  request: { query: listAdminAuditLogQuery },
  responses: {
    200: jsonResponse("Audit log entries, newest first", adminAuditLogSchema),
    400: errorResponse(
      "Invalid query: an action that is not lowercase letters and underscores with at most one dot, a filter that is too long, or a page or limit outside its range",
    ),
    401: errorResponse("Authentication required"),
    403: forbidden,
  },
});

const getSystemStatusRoute = createRoute({
  method: "get",
  operationId: "getAdminSystemStatus",
  path: "/system",
  tags: ["Admin"],
  summary: "Get system status",
  description:
    "Returns the health of this API instance and the services it uses: version, uptime, database, WebSockets, Redis fan-out, SMTP, object storage, sign-in options, integration providers and setup diagnostics. The checks run on every request and each gives up after 3 seconds, so one unreachable service can't block the response. Realtime numbers cover only the API instance that answers. Only statuses, counts and short error categories are returned, never hosts, credentials or secrets. Requires the `system:read` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("system:read"),
  ] as const,
  responses: {
    200: jsonResponse("Status of this instance", adminSystemStatusSchema),
    403: forbidden,
  },
});

const sendTestEmailRoute = createRoute({
  method: "post",
  operationId: "sendAdminTestEmail",
  path: "/system/test-email",
  tags: ["Admin"],
  summary: "Send a test email",
  description:
    "Sends a test email to the calling administrator's own address to check the SMTP settings. There is no recipient parameter and no request body. Limited to 5 per administrator every 10 minutes on each API instance. Records `email.test_sent` in the audit log. Requires the `system:read` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("system:read"),
  ] as const,
  responses: {
    200: jsonResponse(
      "The mail server accepted the test email",
      adminTestEmailResultSchema,
    ),
    403: forbidden,
    409: errorResponse(
      "SMTP is not configured on this instance (code SMTP_NOT_CONFIGURED)",
    ),
    429: errorResponse(
      "Too many test emails (code RATE_LIMITED); retry after the number of seconds in the `Retry-After` header",
    ),
    502: errorResponse(
      "The mail server did not accept the test email (code SMTP_SEND_FAILED); the message includes the SMTP error code",
    ),
  },
});

const getOverviewRoute = createRoute({
  method: "get",
  operationId: "getAdminOverview",
  path: "/overview",
  tags: ["Admin"],
  summary: "Get the administration overview",
  description:
    "Returns a summary for the administration home page: user and workspace counts, the five newest users and administrative actions, compact service checks, and configuration warnings. Activity is based on session refreshes within 30 days and excludes deactivated accounts. The service checks run on every request, as for the system status. No credentials or audit metadata are returned. Requires all four instance permissions: `users:read`, `workspaces:read`, `audit:read`, and `system:read`; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission(
      "users:read",
      "workspaces:read",
      "audit:read",
      "system:read",
    ),
  ] as const,
  responses: {
    200: jsonResponse("Instance overview", adminOverviewSchema),
    401: errorResponse("Authentication required"),
    403: forbidden,
  },
});

const admin = apiRouter()
  .openapi(getOverviewRoute, async (c) => c.json(await getOverview(), 200))
  .openapi(getAccessRoute, async (c) => {
    const { permissions } = await getUserAccess(c.get("userId"));
    return c.json({ permissions }, 200);
  })
  .openapi(listUsersRoute, async (c) =>
    c.json(await listUsers(c.req.valid("query")), 200),
  )
  .openapi(listWorkspacesRoute, async (c) =>
    c.json(await listWorkspaces(c.req.valid("query")), 200),
  )
  .openapi(listWorkspaceMembersRoute, async (c) =>
    c.json(await listWorkspaceMembers(c.req.valid("param").workspaceId), 200),
  )
  .openapi(listWorkspaceRolesRoute, async (c) =>
    c.json(await listWorkspaceRoles(c.req.valid("param").workspaceId), 200),
  )
  .openapi(addWorkspaceMemberRoute, async (c) =>
    c.json(
      await addWorkspaceMember(
        {
          workspaceId: c.req.valid("param").workspaceId,
          ...c.req.valid("json"),
        },
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(updateWorkspaceMemberRoleRoute, async (c) =>
    c.json(
      await updateWorkspaceMemberRole(
        { ...c.req.valid("param"), role: c.req.valid("json").role },
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(removeWorkspaceMemberRoute, async (c) =>
    c.json(
      await removeWorkspaceMember(c.req.valid("param"), adminAuditRequest(c)),
      200,
    ),
  )
  .openapi(getSystemStatusRoute, async (c) =>
    c.json(await getSystemStatus(), 200),
  )
  .openapi(sendTestEmailRoute, async (c) =>
    c.json(
      await sendAdminTestEmail(
        { userId: c.get("userId"), email: c.get("userEmail") },
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(transferWorkspaceOwnershipRoute, async (c) =>
    c.json(
      await transferWorkspaceOwnership(
        {
          workspaceId: c.req.valid("param").workspaceId,
          userId: c.req.valid("json").userId,
        },
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(archiveWorkspaceRoute, async (c) =>
    c.json(
      await archiveWorkspace(
        c.req.valid("param").workspaceId,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(restoreWorkspaceRoute, async (c) =>
    c.json(
      await restoreWorkspace(
        c.req.valid("param").workspaceId,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(deleteWorkspaceRoute, async (c) =>
    c.json(
      await deleteWorkspace(
        c.req.valid("param").workspaceId,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(listAuditLogRoute, async (c) =>
    c.json(await listAuditLog(c.req.valid("query")), 200),
  )
  .route("/users", adminUserRoutes)
  .route("/users", adminUserAccountRoutes)
  .route("/roles", adminRoleRoutes)
  .route("/settings", adminSettingsRoutes)
  .route("/providers", adminProviderRoutes)
  .route("/webhooks", adminWebhookRoutes)
  .route("/", adminUserSecurityRoutes);

export default admin;
