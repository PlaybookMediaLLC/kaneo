import { brandText } from "@kaneo/branding";
import { z } from "../openapi";
import { MANAGED_PROFILE_FIELDS } from "../utils/custom-oauth-env";

export const avatarSchema = z
  .object({
    id: z.string().openapi({
      description:
        "ID of the stored avatar. A new ID is issued every time the avatar is replaced.",
      example: "yodwh0iimi26g59fib7eqzer",
    }),
    url: z.string().openapi({
      description:
        "Root-relative public URL of the stored avatar, served by `getUserAvatar` at /api/user/avatar/{id}.",
      example: "/api/user/avatar/yodwh0iimi26g59fib7eqzer",
    }),
    size: z.number().openapi({
      description: "Decoded size of the image, in bytes.",
      example: 48213,
    }),
  })
  .openapi("UserAvatar", {
    description: "An avatar image uploaded for the current user.",
  });

export const avatarDeletedSchema = z
  .object({
    deleted: z.boolean().openapi({
      description: "False when the user had no uploaded avatar to remove.",
      example: true,
    }),
  })
  .openapi("UserAvatarDeleted", {
    description: "Result of removing the current user's uploaded avatar.",
  });

export const currentUserSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the user.",
      example: "vpptt8t3d7ft91y45poatb3p",
    }),
    name: z.string().openapi({
      description: "Display name of the user.",
      example: "Jane Doe",
    }),
    email: z.string().openapi({
      description: "Email address of the user.",
      example: "jane@example.com",
    }),
    image: z.string().nullable().openapi({
      description:
        "URL of the user's profile picture: an uploaded avatar under `/api/user/avatar/{id}` or a URL from a sign-in provider. Null when none is set.",
      example: "/api/user/avatar/yodwh0iimi26g59fib7eqzer",
    }),
    role: z.string().nullable().openapi({
      description:
        "Instance role of the user: `admin` for an instance administrator, `user`, or the name of a custom instance role. Several roles are comma-separated. Null when no role is set. This is not a workspace role.",
      example: "user",
    }),
    managedProfileFields: z.array(z.enum(MANAGED_PROFILE_FIELDS)).openapi({
      description: brandText(
        "Profile fields the custom OAuth/OIDC provider manages for this user. Kaneo updates them at sign-in and refuses changes to them.",
      ),
      example: ["name", "image"],
    }),
  })
  .openapi("CurrentUser", {
    description: "The signed-in user's profile.",
  });

export const supportWidgetTokenSchema = z
  .union([
    z.object({
      enabled: z.literal(false),
    }),
    z.object({
      enabled: z.literal(true),
      workspace: z.string(),
      instanceUrl: z.string(),
      ssoToken: z.string(),
    }),
  ])
  .openapi("SupportWidgetToken", {
    description:
      "Short-lived signed HS256 JWT identity payload for the embedded Albus support widget.",
  });
