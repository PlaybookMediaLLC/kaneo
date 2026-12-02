import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { requireInstancePermission } from "./roles/require-instance-permission";
import {
  getOidcProviderConfigView,
  getSmtpProviderConfigView,
  saveOidcProviderConfig,
  saveSmtpProviderConfig,
} from "./providers/provider-config";

const forbidden = errorResponse(
  "The caller lacks the `instance:settings` instance permission (code INSTANCE_PERMISSION_REQUIRED), or the request used an API key instead of a user session (code SESSION_REQUIRED)",
);

const lockedByEnv = z.boolean().openapi({
  description:
    "Whether environment variables set this configuration. When true, the values shown come from the environment and saving returns 409.",
  example: false,
});

const smtpConfigSchema = z
  .object({
    configured: z.boolean().openapi({
      description: "Whether an SMTP host is set.",
      example: true,
    }),
    lockedByEnv,
    host: z.string().openapi({
      description: "SMTP server host name, or an empty string when not set.",
      example: "smtp.example.com",
    }),
    port: z.number().int().openapi({
      description: "SMTP server port. 587 when not set.",
      example: 587,
    }),
    secure: z.boolean().openapi({
      description:
        "Whether the connection uses TLS from the start (usually port 465) instead of upgrading with STARTTLS.",
      example: false,
    }),
    username: z.string().openapi({
      description:
        "User name for SMTP authentication, or an empty string for none.",
      example: "mailer@example.com",
    }),
    hasPassword: z.boolean().openapi({
      description:
        "Whether a password is stored. The password itself is never returned.",
      example: true,
    }),
    from: z.string().openapi({
      description: "Sender address for outgoing email.",
      example: "Projects <noreply@example.com>",
    }),
  })
  .openapi("AdminSmtpProviderConfig", {
    description: "Saved SMTP settings with the password redacted.",
  });

const smtpConfigBody = z.object({
  host: z.string().trim().min(1).max(255).openapi({
    description: "SMTP server host name.",
    example: "smtp.example.com",
  }),
  port: z.number().int().min(1).max(65535).default(587).openapi({
    description: "SMTP server port.",
    example: 587,
  }),
  secure: z.boolean().default(false).openapi({
    description:
      "Whether to use TLS from the start (usually port 465) instead of upgrading with STARTTLS.",
    example: false,
  }),
  username: z.string().trim().max(255).default("").openapi({
    description: "User name for SMTP authentication. Empty for none.",
    example: "mailer@example.com",
  }),
  password: z.string().max(512).optional().openapi({
    description:
      "Password for SMTP authentication. Omit it to keep the stored password; send an empty string to remove it.",
    example: "correct-horse-battery-staple",
  }),
  from: z.string().trim().min(3).max(255).openapi({
    description: "Sender address for outgoing email.",
    example: "Projects <noreply@example.com>",
  }),
});

const oidcConfigSchema = z
  .object({
    configured: z.boolean().openapi({
      description: "Whether both an issuer and a client ID are set.",
      example: true,
    }),
    lockedByEnv,
    issuer: z.string().openapi({
      description:
        "Issuer or discovery URL of the OIDC provider, or an empty string when not set.",
      example: "https://id.example.com/realms/acme",
    }),
    clientId: z.string().openapi({
      description:
        "OAuth client ID registered with the provider, or an empty string when not set.",
      example: "acme-web",
    }),
    hasClientSecret: z.boolean().openapi({
      description:
        "Whether a client secret is stored. The secret itself is never returned.",
      example: true,
    }),
    scopes: z.string().openapi({
      description: "Space-separated OAuth scopes requested at sign-in.",
      example: "openid email profile groups",
    }),
    groupsClaim: z.string().openapi({
      description: "Name of the ID token claim that lists the user's groups.",
      example: "groups",
    }),
    lockProfileFields: z.boolean().openapi({
      description:
        "Whether profile fields that come from the provider are locked against editing.",
      example: false,
    }),
  })
  .openapi("AdminOidcProviderConfig", {
    description: "Saved OIDC settings with the client secret redacted.",
  });

const oidcConfigBody = z.object({
  issuer: z.string().url().max(512).openapi({
    description: "Issuer or discovery URL of the OIDC provider.",
    example: "https://id.example.com/realms/acme",
  }),
  clientId: z.string().trim().min(1).max(255).openapi({
    description: "OAuth client ID registered with the provider.",
    example: "acme-web",
  }),
  clientSecret: z.string().max(512).optional().openapi({
    description:
      "OAuth client secret. Omit it to keep the stored secret; send an empty string to remove it.",
    example: "s3cr3t-value-from-provider",
  }),
  scopes: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .default("openid email profile groups")
    .openapi({
      description: "Space-separated OAuth scopes to request at sign-in.",
      example: "openid email profile groups",
    }),
  groupsClaim: z.string().trim().min(1).max(100).default("groups").openapi({
    description: "Name of the ID token claim that lists the user's groups.",
    example: "groups",
  }),
  lockProfileFields: z.boolean().default(false).openapi({
    description:
      "Whether profile fields that come from the provider are locked against editing.",
    example: false,
  }),
});

const getSmtpRoute = createRoute({
  method: "get",
  operationId: "getAdminSmtpProviderConfig",
  path: "/smtp",
  tags: ["Admin"],
  summary: "Get SMTP provider configuration",
  description:
    "Returns the saved SMTP settings, or the ones set by environment variables when `lockedByEnv` is true. The password is never returned; `hasPassword` says whether one is stored. Requires the `instance:settings` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings"),
  ] as const,
  responses: {
    200: jsonResponse("SMTP configuration view", smtpConfigSchema),
    403: forbidden,
  },
});

const putSmtpRoute = createRoute({
  method: "put",
  operationId: "updateAdminSmtpProviderConfig",
  path: "/smtp",
  tags: ["Admin"],
  summary: "Save SMTP provider configuration",
  description:
    "Replaces the saved SMTP settings, encrypted at rest, and returns them with the password redacted. Omitted optional fields take their defaults, except the password, which is kept when omitted. Repeating the same request leaves the same settings. Requires the `instance:settings` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings"),
  ] as const,
  request: {
    body: {
      content: { "application/json": { schema: smtpConfigBody } },
      required: true,
    },
  },
  responses: {
    200: jsonResponse("Saved SMTP configuration view", smtpConfigSchema),
    403: forbidden,
    409: errorResponse(
      "`SMTP_HOST` is set, so environment variables control the SMTP configuration",
    ),
  },
});

const getOidcRoute = createRoute({
  method: "get",
  operationId: "getAdminOidcProviderConfig",
  path: "/oidc",
  tags: ["Admin"],
  summary: "Get OIDC provider configuration",
  description:
    "Returns the saved OIDC single sign-on settings, or the ones set by environment variables when `lockedByEnv` is true. The client secret is never returned; `hasClientSecret` says whether one is stored. Requires the `instance:settings` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings"),
  ] as const,
  responses: {
    200: jsonResponse("OIDC configuration view", oidcConfigSchema),
    403: forbidden,
  },
});

const putOidcRoute = createRoute({
  method: "put",
  operationId: "updateAdminOidcProviderConfig",
  path: "/oidc",
  tags: ["Admin"],
  summary: "Save OIDC provider configuration",
  description:
    "Replaces the saved OIDC single sign-on settings, encrypted at rest, and returns them with the client secret redacted. Omitted optional fields take their defaults, except the client secret, which is kept when omitted. Repeating the same request leaves the same settings. Requires the `instance:settings` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings"),
  ] as const,
  request: {
    body: {
      content: { "application/json": { schema: oidcConfigBody } },
      required: true,
    },
  },
  responses: {
    200: jsonResponse("Saved OIDC configuration view", oidcConfigSchema),
    403: forbidden,
    409: errorResponse(
      "`CUSTOM_OAUTH_CLIENT_ID` or `OIDC_CLIENT_ID` is set, so environment variables control the OIDC configuration",
    ),
  },
});

const adminProviderRoutes = apiRouter()
  .openapi(getSmtpRoute, async (c) =>
    c.json(await getSmtpProviderConfigView(), 200),
  )
  .openapi(putSmtpRoute, async (c) =>
    c.json(
      await saveSmtpProviderConfig(c.req.valid("json"), c.get("userId")),
      200,
    ),
  )
  .openapi(getOidcRoute, async (c) =>
    c.json(await getOidcProviderConfigView(), 200),
  )
  .openapi(putOidcRoute, async (c) =>
    c.json(
      await saveOidcProviderConfig(c.req.valid("json"), c.get("userId")),
      200,
    ),
  );

export default adminProviderRoutes;
