import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import {
  activeSessionListSchema,
  revokedSessionsSchema,
} from "../sessions/response";
import { requireInstancePermission } from "./roles/require-instance-permission";
import { requireManageableUser } from "./roles/require-manageable-user";
import { requireUserSession } from "../utils/require-user-session";
import { adminAuditRequest } from "./audit/admin-audit-request";
import { resetTwoFactor } from "./controllers/reset-two-factor";
import { requireTrustedAdminOrigin } from "./roles/require-trusted-admin-origin";
import listUserApiKeys from "./controllers/list-user-api-keys";
import listUserSessions from "./controllers/list-user-sessions";
import revokeUserApiKey from "./controllers/revoke-user-api-key";
import revokeUserSession from "./controllers/revoke-user-session";
import revokeUserSessions from "./controllers/revoke-user-sessions";
import {
  adminApiKeyListSchema,
  adminRevokedApiKeySchema,
  adminUserApiKeyParam,
  adminUserParam,
  adminUserSessionParam,
} from "./user-security-schema";

const forbidden = errorResponse(
  "The caller lacks the required instance permission (code INSTANCE_PERMISSION_REQUIRED), the user holds instance permissions the caller lacks (code USER_HAS_MORE_PERMISSIONS), or the request used an API key instead of a user session (code SESSION_REQUIRED)",
);
const notFound = errorResponse("No user has this ID");
const manageableUser =
  "The caller must hold every instance permission the user holds, unless the caller is a built-in administrator.";

const listSessionsRoute = createRoute({
  method: "get",
  operationId: "listAdminUserSessions",
  path: "/users/{userId}/sessions",
  tags: ["Admin"],
  summary: "List a user's sessions",
  description: `Lists a user's signed-in sessions with device, IP address, and activity. Session tokens are never returned. \`current\` marks the administrator's own session. Requires the \`users:sessions\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:sessions"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("Active sessions", activeSessionListSchema),
    403: forbidden,
    404: notFound,
  },
});

const revokeSessionRoute = createRoute({
  method: "delete",
  operationId: "revokeAdminUserSession",
  path: "/users/{userId}/sessions/{sessionId}",
  tags: ["Admin"],
  summary: "Sign out one of a user's sessions",
  description: `Ends one of a user's sessions immediately and closes its realtime connections. The administrator's own current session can't be ended here; sign out instead. Records \`session.revoked\` in the audit log. Requires the \`users:sessions\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:sessions"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserSessionParam },
  responses: {
    200: jsonResponse("Session signed out", revokedSessionsSchema),
    403: forbidden,
    404: errorResponse(
      "No user has this ID, or the user has no session with this ID",
    ),
    409: errorResponse(
      "The session is the administrator's current session; sign out instead",
    ),
  },
});

const revokeSessionsRoute = createRoute({
  method: "delete",
  operationId: "revokeAdminUserSessions",
  path: "/users/{userId}/sessions",
  tags: ["Admin"],
  summary: "Sign out all of a user's sessions",
  description: `Ends every session of a user immediately, closes their realtime connections, and returns how many sessions ended. When administrators target themselves, their current session is kept. API keys keep working; revoke them separately. Records \`session.revoked_all\` in the audit log when at least one session ended. Requires the \`users:sessions\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:sessions"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("Sessions signed out", revokedSessionsSchema),
    403: forbidden,
    404: notFound,
  },
});

const listApiKeysRoute = createRoute({
  method: "get",
  operationId: "listAdminUserApiKeys",
  path: "/users/{userId}/api-keys",
  tags: ["Admin"],
  summary: "List a user's API keys",
  description: `Lists a user's API keys, newest first, with their name, first characters, status, and dates. The key and its hash are never returned. Requires the \`users:api_keys\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:api_keys"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("API keys, newest first", adminApiKeyListSchema),
    403: forbidden,
    404: notFound,
  },
});

const revokeApiKeyRoute = createRoute({
  method: "delete",
  operationId: "revokeAdminUserApiKey",
  path: "/users/{userId}/api-keys/{apiKeyId}",
  tags: ["Admin"],
  summary: "Revoke a user's API key",
  description: `Deletes a user's API key so requests with it fail immediately, and closes realtime connections opened with it. Records \`api_key.revoked\` in the audit log with the key's ID and name. Requires the \`users:api_keys\` instance permission; API keys are rejected. ${manageableUser}`,
  middleware: [
    requireUserSession,
    requireInstancePermission("users:api_keys"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserApiKeyParam },
  responses: {
    200: jsonResponse("API key revoked", adminRevokedApiKeySchema),
    403: forbidden,
    404: errorResponse(
      "No user has this ID, or the user has no API key with this ID",
    ),
  },
});

const resetTwoFactorRoute = createRoute({
  method: "delete",
  operationId: "resetAdminUserTwoFactor",
  path: "/users/{userId}/two-factor",
  tags: ["Admin"],
  summary: "Reset a user's authenticator",
  description:
    "Instance administrators can remove another user's authenticator and recovery codes. Ends all sessions, invalidates pending challenges and records the reset in the audit log.",
  middleware: [
    requireUserSession,
    requireTrustedAdminOrigin,
    requireInstancePermission("users:sessions"),
    requireManageableUser,
  ] as const,
  request: { params: adminUserParam },
  responses: {
    200: jsonResponse("Revoked sessions", revokedSessionsSchema),
    403: forbidden,
    404: notFound,
  },
});

export const adminUserSecurityRoutes = apiRouter()
  .openapi(resetTwoFactorRoute, async (c) =>
    c.json(
      await resetTwoFactor(c.req.valid("param").userId, adminAuditRequest(c)),
      200,
    ),
  )
  .openapi(listSessionsRoute, async (c) =>
    c.json(
      await listUserSessions(
        c.req.valid("param").userId,
        c.get("session")?.id ?? null,
      ),
      200,
    ),
  )
  .openapi(revokeSessionRoute, async (c) =>
    c.json(
      await revokeUserSession(
        c.req.valid("param"),
        c.get("session")?.id ?? null,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(revokeSessionsRoute, async (c) =>
    c.json(
      await revokeUserSessions(
        c.req.valid("param").userId,
        c.get("session")?.id ?? null,
        adminAuditRequest(c),
      ),
      200,
    ),
  )
  .openapi(listApiKeysRoute, async (c) =>
    c.json(await listUserApiKeys(c.req.valid("param").userId), 200),
  )
  .openapi(revokeApiKeyRoute, async (c) =>
    c.json(
      await revokeUserApiKey(c.req.valid("param"), adminAuditRequest(c)),
      200,
    ),
  );
