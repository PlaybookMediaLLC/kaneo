import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { adminAuditRequest } from "./audit/admin-audit-request";
import deactivateUser from "./controllers/deactivate-user";
import deleteUser from "./controllers/delete-user";
import reactivateUser from "./controllers/reactivate-user";
import updateUser from "./controllers/update-user";
import { adminDeletedUserSchema, adminUserSchema } from "./response";
import { requireInstancePermission } from "./roles/require-instance-permission";
import { requireManageableUser } from "./roles/require-manageable-user";
import { adminUserParam, updateAdminUserBody } from "./schema";

const forbidden = errorResponse(
  "The caller lacks the required instance permission (code INSTANCE_PERMISSION_REQUIRED), the user holds instance permissions the caller lacks (code USER_HAS_MORE_PERMISSIONS), or the request used an API key instead of a user session (code SESSION_REQUIRED)",
);
const notFound = errorResponse("No user has this ID");
const manageableUser =
  "The caller must hold every instance permission the user holds, unless the caller is a built-in administrator.";

const updateUserRoute = createRoute({
  method: "patch",
  operationId: "updateAdminUser",
  path: "/{userId}",
  tags: ["Admin"],
  summary: "Update a user",
  description: `Changes a user's name, email, or instance role and returns the user. Omitted fields keep their value, and sending the current values changes nothing. Only instance administrators can change a login email. A new address is stored in lowercase and must be verified again. You can't change your own role or remove the role of the last administrator. A role change is recorded in the audit log as \`user.role_changed\`, and name or email changes as \`user.updated\`. Requires the \`users:update\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:update"),
    requireManageableUser,
  ] as const,
  request: {
    params: adminUserParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateAdminUserBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated user", adminUserSchema),
    400: errorResponse(
      "Invalid or empty body, an unknown role (code UNKNOWN_ROLE), a change to your own role (code YOU_CANNOT_CHANGE_YOUR_OWN_ROLE), or removing the last administrator (code CANNOT_REMOVE_LAST_ADMIN)",
    ),
    403: errorResponse(
      "The caller lacks the `users:update` instance permission (code INSTANCE_PERMISSION_REQUIRED), the user holds instance permissions the caller lacks (code USER_HAS_MORE_PERMISSIONS), the role is `admin` and the caller is not an administrator (code ADMIN_ROLE_REQUIRED), the role has permissions the caller lacks (code ROLE_EXCEEDS_YOUR_PERMISSIONS), the identity provider manages the user's name (code PROFILE_FIELD_MANAGED_BY_PROVIDER), or the request used an API key (code SESSION_REQUIRED)",
    ),
    404: notFound,
    409: errorResponse(
      "Another user has this email address (code USER_ALREADY_EXISTS)",
    ),
  },
});

const deactivateUserRoute = createRoute({
  method: "post",
  operationId: "deactivateAdminUser",
  path: "/{userId}/deactivate",
  tags: ["Admin"],
  summary: "Deactivate a user",
  description: `Deactivates a user: blocks them from signing in until reactivated, with no end date, ends all of their sessions and closes their realtime connections, and returns the user. Their data and workspace memberships stay. Records \`user.deactivated\` in the audit log unless the user was already deactivated without an end date. Requires the \`users:disable\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:disable"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("The deactivated user", adminUserSchema),
    400: errorResponse(
      "You can't deactivate yourself (code YOU_CANNOT_BAN_YOURSELF), or the user is the last active administrator (code CANNOT_DEACTIVATE_LAST_ADMIN)",
    ),
    403: forbidden,
    404: notFound,
  },
});

const reactivateUserRoute = createRoute({
  method: "post",
  operationId: "reactivateAdminUser",
  path: "/{userId}/reactivate",
  tags: ["Admin"],
  summary: "Reactivate a user",
  description: `Reactivates a deactivated user so they can sign in again, clears the deactivation reason and end date, and returns the user. Reactivating an active user changes nothing. Records \`user.reactivated\` in the audit log when the user was deactivated. Requires the \`users:disable\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:disable"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("The reactivated user", adminUserSchema),
    400: errorResponse(
      "You can't reactivate yourself (code YOU_CANNOT_UNBAN_YOURSELF)",
    ),
    403: forbidden,
    404: notFound,
  },
});

const deleteUserRoute = createRoute({
  method: "delete",
  operationId: "deleteAdminUser",
  path: "/{userId}",
  tags: ["Admin"],
  summary: "Delete a user",
  description: `Permanently deletes a user's account, the same way they could themselves: workspaces where they are the only member are deleted, and they leave the others. Their sessions end and their realtime connections close. Fails while they are the only owner of a workspace with other members. Records \`user.deleted\` in the audit log. Requires the \`users:delete\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:delete"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("The deleted user", adminDeletedUserSchema),
    400: errorResponse(
      "You can't delete yourself (code YOU_CANNOT_REMOVE_YOURSELF) or the last administrator (code CANNOT_REMOVE_LAST_ADMIN)",
    ),
    403: forbidden,
    404: notFound,
    409: errorResponse(
      "The user is the only owner of a workspace with other members (code SOLE_WORKSPACE_OWNER), or a workspace that would be deleted has an active subscription (code WORKSPACE_HAS_ACTIVE_SUBSCRIPTION)",
    ),
  },
});

const adminUserAccountRoutes = apiRouter()
  .openapi(updateUserRoute, async (c) =>
    c.json(
      await updateUser(
        {
          userId: c.req.valid("param").userId,
          actorId: c.get("userId"),
          ...c.req.valid("json"),
        },
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(deactivateUserRoute, async (c) =>
    c.json(
      await deactivateUser(
        c.req.valid("param").userId,
        c.get("userId"),
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(reactivateUserRoute, async (c) =>
    c.json(
      await reactivateUser(
        c.req.valid("param").userId,
        c.get("userId"),
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(deleteUserRoute, async (c) =>
    c.json(
      await deleteUser(
        c.req.valid("param").userId,
        c.get("userId"),
        adminAuditRequest(c),
      ),
      200,
    ),
  );

export default adminUserAccountRoutes;
