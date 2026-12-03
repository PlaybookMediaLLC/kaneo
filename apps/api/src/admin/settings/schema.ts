import { brandText } from "@kaneo/branding";
import { z } from "../../openapi";

const ENV_LOCKABLE = [
  "registrationEnabled",
  "passwordRegistrationEnabled",
  "workspaceCreationRestricted",
] as const;

export const updateInstanceSettingsBody = z
  .object({
    instanceName: z
      .string()
      .trim()
      .max(60)
      .nullable()
      .optional()
      .openapi({
        description: brandText(
          "Name of the instance, shown in page titles and email headers and subjects. Surrounding spaces are removed. Empty or null restores Kaneo.",
        ),
        example: "Acme Projects",
      }),
    registrationEnabled: z.boolean().optional().openapi({
      description:
        "Whether anyone can create an account. When false, only people with a valid invitation can. Locked when `DISABLE_REGISTRATION=true`.",
      example: true,
    }),
    passwordRegistrationEnabled: z.boolean().optional().openapi({
      description:
        "Whether new accounts can sign up with a password. When false, new accounts must use a social or OIDC provider. Locked when `DISABLE_PASSWORD_REGISTRATION=true`.",
      example: true,
    }),
    requireEmailVerification: z.boolean().optional().openapi({
      description:
        "Whether new password sign-ups must confirm their email before they can sign in. Turning it on requires email delivery to be configured.",
      example: false,
    }),
    defaultRole: z.string().min(1).max(64).optional().openapi({
      description:
        "Instance role given to new users: `user` or a custom role name, never `admin`. You can only choose a role whose permissions you have.",
      example: "user",
    }),
    workspaceCreationRestricted: z.boolean().optional().openapi({
      description:
        "Whether only administrators can create workspaces. Locked when `DISABLE_WORKSPACE_CREATION=true`.",
      example: false,
    }),
    disabledIntegrations: z
      .array(z.string())
      .max(32)
      .optional()
      .openapi({
        description:
          "Integration provider types to turn off, such as `slack` or `github`; see `integrationProviders` in the response for the valid types. Replaces the whole list; send an empty array to turn every provider back on. Turned-off providers stop syncing and delivering, and projects can't connect them.",
        example: ["telegram"],
      }),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: "Nothing to update",
  })
  .openapi({
    description:
      "Settings to change. Send at least one; omitted settings keep their value.",
  });

export type UpdateInstanceSettingsInput = z.infer<
  typeof updateInstanceSettingsBody
>;

export const instanceSettingsSchema = z
  .object({
    instanceName: z
      .string()
      .nullable()
      .openapi({
        description: brandText(
          "Saved name of the instance, or null for the default Kaneo.",
        ),
        example: "Acme Projects",
      }),
    instanceUrl: z
      .string()
      .nullable()
      .openapi({
        description: brandText(
          "Web app URL from `KANEO_CLIENT_URL`. Read-only. Null when it is not set.",
        ),
        example: "https://projects.example.com",
      }),
    registrationEnabled: z.boolean().openapi({
      description:
        "Whether anyone can create an account. When false, only people with a valid invitation can.",
      example: true,
    }),
    passwordRegistrationEnabled: z.boolean().openapi({
      description: "Whether new accounts can sign up with a password.",
      example: true,
    }),
    requireEmailVerification: z.boolean().openapi({
      description:
        "Whether new password sign-ups must confirm their email before they can sign in.",
      example: false,
    }),
    defaultRole: z.string().openapi({
      description:
        "Instance role given to new users: `user` or a custom role name.",
      example: "user",
    }),
    workspaceCreationRestricted: z.boolean().openapi({
      description: "Whether only administrators can create workspaces.",
      example: false,
    }),
    disabledIntegrations: z.array(z.string()).openapi({
      description:
        "Integration provider types that are turned off, in alphabetical order.",
      example: ["telegram"],
    }),
    lockedByEnv: z.array(z.enum(ENV_LOCKABLE)).openapi({
      description:
        "Settings an environment variable forces. Their values here are the effective ones, and changing them returns 409.",
      example: [],
    }),
    emailDeliveryConfigured: z.boolean().openapi({
      description:
        "Whether SMTP is configured, which `requireEmailVerification` needs.",
      example: true,
    }),
    roles: z.array(z.string()).openapi({
      description:
        "Custom instance roles that can be the default role, in alphabetical order.",
      example: ["support"],
    }),
    integrationProviders: z
      .array(
        z.object({
          type: z.string().openapi({
            description:
              "Provider type used in `disabledIntegrations`: `github`, `gitea`, `gitlab`, `slack`, `mattermost`, `discord`, `generic-webhook`, `telegram` or `tangled`.",
            example: "slack",
          }),
          name: z.string().openapi({
            description: "Display name of the provider.",
            example: "Slack",
          }),
        }),
      )
      .openapi({
        description: "Integration providers that can be turned off.",
      }),
  })
  .openapi("InstanceSettings", {
    description:
      "Instance-wide settings with environment overrides applied, and the choices for the default role and integrations.",
  });
