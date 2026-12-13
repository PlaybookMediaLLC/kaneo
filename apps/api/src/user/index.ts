import { HTTPException } from "hono/http-exception";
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
import { listActiveSessions } from "../sessions/list-active-sessions";
import { boundedRequestBody } from "../utils/bounded-request-body";
import { requireUserSession } from "../utils/require-user-session";
import { MAX_AVATAR_BYTES, MAX_AVATAR_REQUEST_BYTES } from "./avatar";
import deleteAvatar from "./controllers/delete-avatar";
import getCurrentUser from "./controllers/get-current-user";
import revokeOwnSession from "./controllers/revoke-own-session";
import saveAvatar from "./controllers/save-avatar";
import {
  requireRemovableAvatar,
  requireUnmanagedAvatar,
} from "./managed-avatar-guards";
import {
  avatarDeletedSchema,
  avatarSchema,
  currentUserSchema,
  supportWidgetTokenSchema,
} from "./response";
import { uploadAvatarBody, userSessionParam } from "./schema";
import { issueSupportWidgetToken } from "./support-widget";

const getCurrentUserRoute = createRoute({
  method: "get",
  operationId: "getCurrentUser",
  path: "/me",
  tags: ["User"],
  summary: "Get current user",
  description:
    "Returns the signed-in user's profile and instance role, with the profile fields a custom OAuth/OIDC provider manages for them. Works with a session or an API key.",
  responses: {
    200: jsonResponse("Current user", currentUserSchema),
    401: errorResponse("Not signed in"),
    404: errorResponse("The authenticated user no longer exists"),
  },
});

const uploadAvatarRoute = createRoute({
  method: "put",
  operationId: "uploadUserAvatar",
  path: "/avatar",
  tags: ["User"],
  summary: "Upload avatar",
  description: `Stores a base64 encoded avatar (PNG, JPEG, or WebP, up to ${Math.floor(
    MAX_AVATAR_BYTES / 1024,
  )}KB) for the current user and returns its public URL. Replaces any existing avatar and issues it a new ID, so the old URL stops working. The user's \`image\` is not changed by this request. Refused when the custom OAuth/OIDC provider manages the profile picture.`,
  middleware: [
    requireUserSession,
    requireUnmanagedAvatar,
    boundedRequestBody(MAX_AVATAR_REQUEST_BYTES),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: uploadAvatarBody } },
    },
  },
  responses: {
    200: jsonResponse("Avatar stored", avatarSchema),
    403: errorResponse(
      "Requires a user session, or the custom OAuth/OIDC provider manages the profile picture (code `PROFILE_FIELD_MANAGED_BY_PROVIDER`)",
    ),
    408: errorResponse("Request body timed out"),
    413: errorResponse("Request body exceeds the upload limit"),
    400: errorResponse(
      "Unsupported content type, data that is not valid base64, an empty image, an image over the size limit, or bytes that don't match the declared type",
    ),
  },
});

const deleteAvatarRoute = createRoute({
  method: "delete",
  operationId: "deleteUserAvatar",
  path: "/avatar",
  tags: ["User"],
  summary: "Delete avatar",
  description:
    "Removes the uploaded avatar of the current user, so its URL stops working. Succeeds even when there was nothing to remove. The user's `image` is not changed by this request. When the custom OAuth/OIDC provider manages the profile picture, removal is allowed only while the user's picture is empty or an uploaded avatar.",
  middleware: [requireUserSession, requireRemovableAvatar] as const,
  responses: {
    200: jsonResponse("Avatar removed", avatarDeletedSchema),
    403: errorResponse(
      "Requires a user session, or the custom OAuth/OIDC provider manages the profile picture and the user's picture comes from the provider (code `PROFILE_FIELD_MANAGED_BY_PROVIDER`)",
    ),
  },
});

const listSessionsRoute = createRoute({
  method: "get",
  operationId: "listOwnSessions",
  path: "/sessions",
  tags: ["User"],
  summary: "List your active sessions",
  description:
    "Lists the current user's unexpired sessions with device, IP address, and activity, marking the one making the request. The current session comes first, then the others from most to least recently active. Tokens are never returned. The list is not paginated. Requires a user session; API keys are rejected.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse(
      "Active sessions, current first",
      activeSessionListSchema,
    ),
    401: errorResponse("Not signed in"),
    403: errorResponse(
      "Authenticated with an API key instead of a user session (code `SESSION_REQUIRED`)",
    ),
  },
});

const revokeSessionRoute = createRoute({
  method: "delete",
  operationId: "revokeOwnSession",
  path: "/sessions/{sessionId}",
  tags: ["User"],
  summary: "Sign out one of your sessions",
  description:
    "Ends another of the current user's sessions by ID and closes its realtime connections. The session is deleted, so its token stops working at once. To end every other session use better-auth's `POST /api/auth/revoke-other-sessions`; to end the current one, sign out. Requires a user session; API keys are rejected.",
  middleware: [requireUserSession] as const,
  request: { params: userSessionParam },
  responses: {
    200: jsonResponse("Session signed out", revokedSessionsSchema),
    401: errorResponse("Not signed in"),
    403: errorResponse(
      "Authenticated with an API key instead of a user session (code `SESSION_REQUIRED`)",
    ),
    404: errorResponse("Session not found among the current user's sessions"),
    409: errorResponse(
      "The session is the one making the request; sign out to end it",
    ),
  },
});

const supportWidgetTokenRoute = createRoute({
  method: "get",
  operationId: "getSupportWidgetToken",
  path: "/support-widget-token",
  tags: ["User"],
  summary: "Get signed support widget identity token",
  description:
    "Issues a short-lived HS256 JWT identifying the signed-in user for the embedded Albus support widget. Returns `{ enabled: false }` when the support widget secret is not configured. Requires a user session.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse(
      "Support widget identity token",
      supportWidgetTokenSchema,
    ),
    401: errorResponse("Not signed in"),
    403: errorResponse(
      "Authenticated with an API key instead of a user session (code `SESSION_REQUIRED`)",
    ),
  },
});

const user = apiRouter()
  .openapi(getCurrentUserRoute, async (c) =>
    c.json(await getCurrentUser(c.get("userId")), 200),
  )
  .openapi(uploadAvatarRoute, async (c) => {
    const { contentType, data } = c.req.valid("json");
    try {
      return c.json(
        await saveAvatar({ userId: c.get("userId"), contentType, data }),
        200,
      );
    } catch (error) {
      throw new HTTPException(400, {
        message:
          error instanceof Error ? error.message : "Invalid avatar upload",
      });
    }
  })
  .openapi(deleteAvatarRoute, async (c) =>
    c.json(await deleteAvatar(c.get("userId")), 200),
  )
  .openapi(listSessionsRoute, async (c) =>
    c.json(
      await listActiveSessions(c.get("userId"), c.get("session")?.id ?? null),
      200,
    ),
  )
  .openapi(revokeSessionRoute, async (c) => {
    const current = c.get("session")?.id ?? "";
    return c.json(
      await revokeOwnSession(
        c.get("userId"),
        current,
        c.req.valid("param").sessionId,
      ),
      200,
    );
  })
  .openapi(supportWidgetTokenRoute, async (c) => {
    c.header("Cache-Control", "private, no-store");
    const activeWorkspaceId =
      (c.get("session") as { activeOrganizationId?: string | null } | undefined)
        ?.activeOrganizationId ?? null;
    return c.json(
      await issueSupportWidgetToken(c.get("userId"), activeWorkspaceId),
      200,
    );
  });

export default user;
