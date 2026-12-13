import { brandText } from "@kaneo/branding";
import { z } from "../openapi";
import { MANAGED_PROFILE_FIELDS } from "../utils/custom-oauth-env";

export const configSchema = z
  .object({
    isCloud: z.boolean().openapi({
      description:
        "Whether the server runs as the hosted cloud service. Cloud-only features, such as billing, depend on it.",
      example: false,
    }),
    instanceName: z.string().openapi({
      description: brandText(
        "Name shown in page titles and emails. Defaults to Kaneo.",
      ),
      example: "Acme Projects",
    }),
    disableRegistration: z.boolean().openapi({
      description:
        "Whether open registration is turned off. When true, only people with a valid invitation can create an account.",
      example: false,
    }),
    disablePasswordRegistration: z.boolean().openapi({
      description:
        "Whether new accounts can't sign up with a password. When true, new accounts must use a social or OIDC provider.",
      example: false,
    }),
    disableEmailOtpSignIn: z.boolean().openapi({
      description:
        "Whether sign-in with a one-time code sent by email is turned off.",
      example: false,
    }),
    disableWorkspaceCreation: z.boolean().openapi({
      description:
        "Whether workspace creation is restricted. When true, only instance admins can create workspaces.",
      example: false,
    }),
    disabledIntegrations: z.array(z.string()).openapi({
      description:
        "Integration provider types an administrator turned off, such as `slack`.",
      example: ["slack"],
    }),
    isDemoMode: z.boolean().openapi({
      description: "Whether demo mode is turned on for this server.",
      example: false,
    }),
    hasSmtp: z.boolean().openapi({
      description:
        "Whether email delivery is configured, so invitations, sign-in codes and password reset emails can be sent.",
      example: true,
    }),
    hasImageUploads: z.boolean().openapi({
      description:
        "Whether S3-compatible storage is configured, so task images and board backgrounds can be uploaded.",
      example: true,
    }),
    hasGithubSignIn: z.boolean().openapi({
      description: "Whether sign-in with GitHub is configured.",
      example: true,
    }),
    hasGoogleSignIn: z.boolean().openapi({
      description: "Whether sign-in with Google is configured.",
      example: false,
    }),
    hasDiscordSignIn: z.boolean().openapi({
      description: "Whether sign-in with Discord is configured.",
      example: false,
    }),
    hasCustomOAuth: z.boolean().openapi({
      description:
        "Whether a custom OAuth/OIDC provider is configured for sign-in.",
      example: false,
    }),
    hasGuestAccess: z.boolean().openapi({
      description:
        "Whether people can sign in as a guest without an account. False when guest access or the login form is turned off, or when open or password registration is turned off.",
      example: false,
    }),
    disableLoginForm: z.boolean().openapi({
      description:
        "Whether local sign-in (password, email code and password reset) is turned off. When true, people must use a social or OIDC provider.",
      example: false,
    }),
    customOAuthName: z.string().nullable().openapi({
      description:
        "Label for the custom OAuth provider on the sign-in page. Null means the generic SSO label.",
      example: "Acme SSO",
    }),
    customOAuthAutoLogin: z.boolean().openapi({
      description:
        "Whether the sign-in page sends people straight to the custom OAuth/OIDC provider when one is configured.",
      example: false,
    }),
    customOAuthLogoutUrl: z.string().nullable().openapi({
      description:
        "Logout URL of the custom OAuth/OIDC provider. The web app sends people there after they sign out, with the id_token as `id_token_hint` when one is stored. Null when not configured.",
      example: "https://sso.example.com/logout",
    }),
    customOAuthManagedProfileFields: z
      .array(z.enum(MANAGED_PROFILE_FIELDS))
      .openapi({
        description:
          "Profile fields the custom OAuth/OIDC provider manages for people with a linked provider account.",
        example: ["name", "image"],
      }),
    customOAuthAccountUrl: z.string().nullable().openapi({
      description:
        "Account page of the custom OAuth/OIDC provider, where people change managed profile fields. Null when not configured.",
      example: "https://sso.example.com/account",
    }),
    billingEnabled: z.boolean().openapi({
      description:
        "Whether billing is available. Only possible on the hosted cloud service with a payment provider configured.",
      example: false,
    }),
    supportWidget: z
      .object({
        workspace: z.string().openapi({
          description:
            "Workspace ID or slug that hosts the embedded support widget.",
          example: "albus",
        }),
        instanceUrl: z.string().openapi({
          description:
            "Base URL of the Albus instance serving the support widget, or empty string for same-origin.",
          example: "https://app.usealbus.app",
        }),
      })
      .nullable()
      .optional()
      .openapi({
        description:
          "Public configuration for the built-in Albus support widget, or null when not configured.",
      }),
  })
  .openapi("Config", {
    description:
      "Public settings of the server: its name and which sign-in methods, registration paths, integrations and features are enabled.",
  });
