import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { adminAuditRequest } from "./audit/admin-audit-request";
import getAdminSettings from "./controllers/get-admin-settings";
import updateAdminSettings from "./controllers/update-admin-settings";
import { requireInstancePermission } from "./roles/require-instance-permission";
import {
  instanceSettingsSchema,
  updateInstanceSettingsBody,
} from "./settings/schema";

const forbidden = errorResponse(
  "The caller lacks the `instance:settings` instance permission (code INSTANCE_PERMISSION_REQUIRED), or the request used an API key instead of a user session (code SESSION_REQUIRED)",
);

const getSettingsRoute = createRoute({
  method: "get",
  operationId: "getInstanceSettings",
  path: "/",
  tags: ["Admin"],
  summary: "Get instance settings",
  description:
    "Returns the instance-wide settings with environment overrides applied, which settings an environment variable locks, and the choices for the default role and turned-off integrations. Requires the `instance:settings` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings"),
  ] as const,
  responses: {
    200: jsonResponse("Instance settings", instanceSettingsSchema),
    403: forbidden,
  },
});

const updateSettingsRoute = createRoute({
  method: "patch",
  operationId: "updateInstanceSettings",
  path: "/",
  tags: ["Admin"],
  summary: "Update instance settings",
  description:
    "Changes one or more instance-wide settings and returns all of them. Other API instances apply a change within a few seconds. Changed settings are recorded in the audit log as `instance.settings_updated`; a request that changes nothing records nothing. Requires the `instance:settings` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings"),
  ] as const,
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: updateInstanceSettingsBody } },
    },
  },
  responses: {
    200: jsonResponse("The saved settings", instanceSettingsSchema),
    400: errorResponse(
      "Invalid or empty body, `admin` as the default role (code ADMIN_DEFAULT_ROLE), an unknown role (code UNKNOWN_ROLE), an unknown integration type (code UNKNOWN_INTEGRATION), or email verification without SMTP (code EMAIL_DELIVERY_NOT_CONFIGURED)",
    ),
    403: errorResponse(
      "The caller lacks the `instance:settings` instance permission (code INSTANCE_PERMISSION_REQUIRED), chose a default role with permissions they lack (code ROLE_EXCEEDS_YOUR_PERMISSIONS), or used an API key (code SESSION_REQUIRED)",
    ),
    409: errorResponse(
      "An environment variable locks the setting (code SETTING_LOCKED_BY_ENV)",
    ),
  },
});

const adminSettingsRoutes = apiRouter()
  .openapi(getSettingsRoute, async (c) => c.json(await getAdminSettings(), 200))
  .openapi(updateSettingsRoute, async (c) =>
    c.json(
      await updateAdminSettings(c.req.valid("json"), adminAuditRequest(c)),
      200,
    ),
  );

export default adminSettingsRoutes;
