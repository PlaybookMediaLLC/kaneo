import { brandText } from "@kaneo/branding";
import { z } from "../../openapi";
import { serviceStatusSchema } from "./service-status";

const errorCode = z.string().nullable().openapi({
  description:
    "Short failure category such as TIMEOUT, ECONNREFUSED or HTTP_403, or null when the check passed or did not run. Never contains hosts, credentials or server messages.",
  example: null,
});

const configured = z.boolean().openapi({
  description: "Whether the service is configured on this instance.",
  example: true,
});

export const adminSystemStatusSchema = z
  .object({
    checkedAt: z.string().openapi({
      format: "date-time",
      description: "Time the checks ran, in UTC.",
      example: "2026-12-01T10:15:30.000Z",
    }),
    version: z
      .string()
      .nullable()
      .openapi({
        description: brandText(
          "Kaneo release version of this API instance, or null when it is unknown.",
        ),
        example: "2.14.0",
      }),
    api: z
      .object({
        status: serviceStatusSchema,
        uptimeSeconds: z.number().int().openapi({
          description: "Seconds since this API process started.",
          example: 86400,
        }),
        nodeVersion: z.string().openapi({
          description: "Node.js version running this API instance.",
          example: "v22.12.0",
        }),
      })
      .openapi({ description: "This API process. Its status is always `ok`." }),
    database: z
      .object({
        status: serviceStatusSchema,
        serverVersion: z.string().nullable().openapi({
          description:
            "PostgreSQL server version, or null when the database could not be reached.",
          example: "16.6",
        }),
        latencyMs: z.number().int().nullable().openapi({
          description:
            "Round-trip time of a test query in milliseconds, or null when the database could not be reached.",
          example: 3,
        }),
        migrationsApplied: z.number().int().nullable().openapi({
          description:
            "Number of applied database migrations, or null when they could not be counted.",
          example: 128,
        }),
        errorCode,
      })
      .openapi({ description: "Connection to PostgreSQL." }),
    realtime: z
      .object({
        status: serviceStatusSchema,
        adapter: z.enum(["in-memory", "redis"]).nullable().openapi({
          description:
            "How events reach WebSocket clients: `in-memory` for a single instance, `redis` to fan out across instances. Null before WebSockets start.",
          example: "in-memory",
        }),
        connections: z.number().int().openapi({
          description: "Open WebSocket connections on this API instance.",
          example: 14,
        }),
        connectedUsers: z.number().int().openapi({
          description:
            "Distinct people with an open connection to this instance.",
          example: 9,
        }),
      })
      .openapi({
        description:
          "Realtime delivery on this API instance. `warning` when Redis fan-out is used but Redis is not healthy; `down` before WebSockets start.",
      }),
    redis: z
      .object({
        status: serviceStatusSchema,
        mode: z.enum(["standalone", "sentinel", "cluster"]).nullable().openapi({
          description:
            "Redis deployment mode, or null when Redis is not configured or its configuration is invalid.",
          example: null,
        }),
        errorCode,
      })
      .openapi({
        description:
          "Redis, used only to fan realtime events out across API instances. `not_configured` is healthy for a single instance.",
      }),
    email: z
      .object({
        status: serviceStatusSchema,
        configured,
        errorCode,
      })
      .openapi({ description: "Connection to the SMTP server." }),
    storage: z
      .object({
        status: serviceStatusSchema,
        configured,
        errorCode,
      })
      .openapi({
        description:
          "Object storage for uploads. `warning` when an S3 bucket answers with 403, which upload-only access policies do on purpose.",
      }),
    auth: z
      .object({
        passwordSignIn: z.boolean().openapi({
          description:
            "Whether the email and password sign-in form is offered.",
          example: true,
        }),
        emailOtpSignIn: z.boolean().openapi({
          description:
            "Whether people can sign in with a one-time code sent by email.",
          example: true,
        }),
        registration: z.boolean().openapi({
          description: "Whether new accounts can be created.",
          example: true,
        }),
        passwordRegistration: z.boolean().openapi({
          description: "Whether new accounts can sign up with a password.",
          example: true,
        }),
        guestAccess: z.boolean().openapi({
          description:
            "Whether people can continue as a guest without an email address.",
          example: false,
        }),
        workspaceCreation: z.boolean().openapi({
          description:
            "Whether every user can create workspaces. False when only administrators can.",
          example: true,
        }),
        providers: z
          .array(
            z.object({
              id: z.enum(["github", "google", "discord", "custom"]).openapi({
                description:
                  "Sign-in provider: `github`, `google`, `discord`, or `custom` for the OIDC provider.",
                example: "github",
              }),
              name: z.string().openapi({
                description: "Display name of the provider.",
                example: "GitHub",
              }),
              status: serviceStatusSchema,
            }),
          )
          .openapi({
            description:
              "Social and OIDC sign-in providers. `warning` means the provider is only partly configured.",
          }),
      })
      .openapi({
        description:
          "Sign-in options this instance offers. Never includes client IDs, secrets or provider URLs.",
      }),
    integrations: z
      .array(
        z.object({
          type: z.string().openapi({
            description: "Provider type, such as `github` or `slack`.",
            example: "github",
          }),
          name: z.string().openapi({
            description: "Display name of the provider.",
            example: "GitHub",
          }),
          status: serviceStatusSchema,
          requiresInstanceSetup: z.boolean().openapi({
            description:
              "Whether the provider needs instance settings. Others are connected per project.",
            example: true,
          }),
          connectedProjects: z.number().int().nullable().openapi({
            description:
              "Projects with an active connection to this provider. Null when the database could not be read.",
            example: 4,
          }),
        }),
      )
      .openapi({ description: "Integration providers and their use." }),
    doctor: z
      .array(
        z.object({
          id: z
            .enum([
              "public_url",
              "pgvector",
              "storage",
              "email",
              "inbound_email",
              "ai_provider",
            ])
            .openapi({
              description:
                "Check name: `public_url` (web app URL and HTTPS), `pgvector` (PostgreSQL vector extension), `storage`, `email` (outbound SMTP), `inbound_email` or `ai_provider`.",
              example: "public_url",
            }),
          status: serviceStatusSchema,
          detail: z.string().openapi({
            description: "Short human-readable result of the check.",
            example: "Public URL configured",
          }),
          remediation: z.string().nullable().openapi({
            description:
              "Suggested fix, or null when nothing needs to be done.",
            example: null,
          }),
        }),
      )
      .optional()
      .openapi({
        description:
          "Setup diagnostics with suggested fixes. Never contains secrets or credentials.",
      }),
  })
  .openapi("AdminSystemStatus", {
    description:
      "Health of this API instance and the services it uses. Only statuses, counts and short error categories are included.",
  });

export const adminTestEmailResultSchema = z
  .object({
    sent: z.literal(true).openapi({
      description: "Always `true`: the mail server accepted the email.",
    }),
    to: z.string().openapi({
      description: "The administrator's own address, the only recipient.",
      example: "grace@example.com",
    }),
  })
  .openapi("AdminTestEmailResult", {
    description: "Confirmation that the test email was accepted.",
  });
