import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { notificationPreferenceSchema } from "./response";
import {
  updatePreferencesBody,
  upsertWorkspaceRuleBody,
  workspaceIdParam,
} from "./schema";
import {
  deleteWorkspaceRule,
  getNotificationPreferences,
  updateNotificationPreferences,
  upsertWorkspaceRule,
} from "./service";

const preferencesResponse = (description: string) =>
  jsonResponse(description, notificationPreferenceSchema);

const getPreferencesRoute = createRoute({
  method: "get",
  operationId: "getNotificationPreferences",
  path: "/",
  tags: ["Notification Preferences"],
  summary: "Get notification preferences",
  description:
    "Returns how the current user is notified: global channel settings, notification categories and per-workspace delivery rules. A user who never saved preferences gets the defaults. Configured secrets are reported as booleans plus a masked preview, never in full.",
  responses: {
    200: preferencesResponse("The current user's notification preferences"),
  },
});

const updatePreferencesRoute = createRoute({
  method: "put",
  operationId: "updateNotificationPreferences",
  path: "/",
  tags: ["Notification Preferences"],
  summary: "Update notification preferences",
  description:
    "Updates the current user's global channel settings and notification categories, and returns the full preferences. Omitted fields keep their stored value. Secrets (`ntfyToken`, `gotifyToken`, `webhookSecret`) are write-only: a value replaces the stored one and null clears it. When a channel is on, or any of its fields is sent, its settings are validated: email needs an account email address, ntfy a server URL and topic, Gotify a server URL and app token, and the webhook a URL; server and webhook URLs must use http or https on a public address. Side effect on the user's active workspace rules that have a channel on: channels that are off or incomplete globally are turned off there, and a channel this request turns on globally is turned on there.",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: updatePreferencesBody } },
    },
  },
  responses: {
    200: preferencesResponse("The updated preferences"),
    400: errorResponse(
      "The body failed validation, a turned-on channel is missing required settings, or a URL is invalid or not public",
    ),
  },
});

const upsertWorkspaceRuleRoute = createRoute({
  method: "put",
  operationId: "upsertNotificationPreferenceWorkspaceRule",
  path: "/workspaces/{workspaceId}",
  tags: ["Notification Preferences"],
  summary: "Create or replace workspace rule",
  description:
    "Creates or replaces the current user's delivery rule for one workspace and returns the full preferences. Notifications about the workspace and its tasks are sent to email, ntfy, Gotify or the webhook only through an active rule. Each channel turned on in the rule must already be turned on and configured in the global settings. With `projectMode` set to `selected`, the rule covers only tasks in the listed projects; projects already in the rule that the user can no longer access are kept. Requires membership in the workspace.",
  request: {
    params: workspaceIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: upsertWorkspaceRuleBody } },
    },
  },
  responses: {
    200: preferencesResponse("The updated preferences"),
    400: errorResponse(
      "The body failed validation, no project was selected, a selected project is not in the workspace or not accessible, or a channel is not turned on globally",
    ),
    403: errorResponse("The current user is not a member of the workspace"),
  },
});

const deleteWorkspaceRuleRoute = createRoute({
  method: "delete",
  operationId: "deleteNotificationPreferenceWorkspaceRule",
  path: "/workspaces/{workspaceId}",
  tags: ["Notification Preferences"],
  summary: "Delete workspace rule",
  description:
    "Deletes the current user's delivery rule for a workspace and returns the full preferences. Without a rule, notifications from that workspace are no longer sent to email, ntfy, Gotify or the webhook; in-app notifications continue. Requires membership in the workspace.",
  request: { params: workspaceIdParam },
  responses: {
    200: preferencesResponse("The updated preferences"),
    403: errorResponse("The current user is not a member of the workspace"),
    404: errorResponse("The current user has no rule for this workspace"),
  },
});

const notificationPreferences = apiRouter()
  .openapi(getPreferencesRoute, async (c) =>
    c.json(
      await getNotificationPreferences(
        c.get("userId"),
        c.get("userEmail") || null,
      ),
      200,
    ),
  )
  .openapi(updatePreferencesRoute, async (c) =>
    c.json(
      await updateNotificationPreferences(
        c.get("userId"),
        c.get("userEmail") || null,
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(upsertWorkspaceRuleRoute, async (c) =>
    c.json(
      await upsertWorkspaceRule(
        c.get("userId"),
        c.req.valid("param").workspaceId,
        c.get("userEmail") || null,
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(deleteWorkspaceRuleRoute, async (c) =>
    c.json(
      await deleteWorkspaceRule(
        c.get("userId"),
        c.req.valid("param").workspaceId,
        c.get("userEmail") || null,
      ),
      200,
    ),
  );

export default notificationPreferences;
