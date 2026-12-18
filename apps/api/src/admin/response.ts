import { z } from "../openapi";

const isoTimestamp = z.string().openapi({ format: "date-time" });

export const adminUserSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the user.",
      example: "dvbh5d4ue1zvi3duyefsoqma",
    }),
    name: z.string().openapi({
      description: "Display name of the user.",
      example: "Ada Lovelace",
    }),
    email: z.string().openapi({
      description: "Email address the user signs in with.",
      example: "ada@example.com",
    }),
    twoFactorEnabled: z.boolean().openapi({
      description: "Whether the user has verified an authenticator app.",
      example: false,
    }),
    emailVerified: z.boolean().openapi({
      description: "Whether the user has confirmed their email address.",
      example: true,
    }),
    isAnonymous: z.boolean().openapi({
      description:
        "Whether this is a guest account created without an email address.",
      example: false,
    }),
    image: z.string().nullable().openapi({
      description:
        "URL of the user's profile picture: a picture from their sign-in provider, or the path of an uploaded picture under `/api/user/avatar/`. Null when they have none.",
      example: "/api/user/avatar/yodwh0iimi26g59fib7eqzer",
    }),
    createdAt: isoTimestamp.openapi({
      description: "Time the account was created, in UTC.",
      example: "2026-10-04T08:15:00.000Z",
    }),
    updatedAt: isoTimestamp.openapi({
      description: "Time the account was last changed, in UTC.",
      example: "2026-11-18T16:42:10.000Z",
    }),
    role: z.string().nullable().openapi({
      description:
        "Instance roles as a comma-separated list: `admin`, `user`, or custom role names. Null when no role is stored, which grants no instance permissions.",
      example: "user",
    }),
    banned: z.boolean().openapi({
      description:
        "Whether the account is deactivated and cannot sign in. False once a ban's expiry time has passed.",
      example: false,
    }),
    banReason: z.string().nullable().openapi({
      description:
        "Reason stored with the deactivation, or null when the account was never deactivated or has been reactivated.",
      example: null,
    }),
    banExpires: isoTimestamp.nullable().openapi({
      description:
        "Time a deactivation ends, in UTC. Null when the account is not deactivated or the deactivation has no end; administrators deactivate without an end.",
      example: null,
    }),
    lastActiveAt: isoTimestamp.nullable().openapi({
      description:
        "Time one of the user's current sessions was last refreshed, in UTC. Null when they have no session.",
      example: "2026-11-30T21:03:44.000Z",
    }),
    signInMethods: z.array(z.string()).openapi({
      description:
        "Linked sign-in methods in alphabetical order: `credential` (password), `github`, `google`, `discord`, or `custom` (OIDC). Empty when the user has none, for example before they choose a password.",
      example: ["credential", "github"],
    }),
  })
  .openapi("AdminUser", {
    description: "A user account as administrators see it.",
  });

export const adminUserListSchema = z
  .object({
    users: z.array(adminUserSchema).openapi({
      description: "Users on this page, newest account first.",
    }),
    total: z.number().int().openapi({
      description: "Number of users matching the search, across all pages.",
      example: 42,
    }),
  })
  .openapi("AdminUserList", { description: "One page of users." });

const adminWorkspaceOwnerSchema = z.object({
  id: z.string().openapi({
    description: "ID of the user.",
    example: "vpptt8t3d7ft91y45poatb3p",
  }),
  name: z.string().openapi({
    description: "Display name of the user.",
    example: "Grace Hopper",
  }),
  email: z.string().openapi({
    description: "Email address of the user.",
    example: "grace@example.com",
  }),
});

export const adminWorkspaceSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the workspace.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    name: z.string().openapi({
      description: "Display name of the workspace.",
      example: "Acme Engineering",
    }),
    slug: z.string().openapi({
      description: "URL-safe identifier of the workspace.",
      example: "acme-engineering",
    }),
    createdAt: isoTimestamp.openapi({
      description: "Time the workspace was created, in UTC.",
      example: "2026-09-12T10:00:00.000Z",
    }),
    memberCount: z.number().int().openapi({
      description: "Number of members, owners included.",
      example: 12,
    }),
    projectCount: z.number().int().openapi({
      description: "Number of projects, archived projects included.",
      example: 7,
    }),
    owners: z.array(adminWorkspaceOwnerSchema).openapi({
      description:
        "Members who hold the `owner` role. Empty when the workspace has no owner, for example after the owner's account was deleted.",
    }),
    archivedAt: isoTimestamp.nullable().openapi({
      description:
        "Time an administrator archived the workspace, in UTC, or null when it is active.",
      example: null,
    }),
    archivedBy: adminWorkspaceOwnerSchema.nullable().openapi({
      description:
        "Administrator who archived the workspace. Null when it is active or when that account was deleted.",
    }),
  })
  .openapi("AdminWorkspace", {
    description: "A workspace as administrators see it.",
  });

export const adminWorkspaceArchiveStateSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the workspace.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    archivedAt: isoTimestamp.nullable().openapi({
      description:
        "Time the workspace was archived, in UTC, or null when it is active.",
      example: "2026-12-01T09:30:00.000Z",
    }),
  })
  .openapi("AdminWorkspaceArchiveState", {
    description: "Whether a workspace is archived.",
  });

export const adminDeletedUserSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the deleted user.",
      example: "dvbh5d4ue1zvi3duyefsoqma",
    }),
  })
  .openapi("AdminDeletedUser", { description: "The user that was deleted." });

export const adminDeletedWorkspaceSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the deleted workspace.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
  })
  .openapi("AdminDeletedWorkspace", {
    description: "The workspace that was deleted.",
  });

export const adminWorkspaceListSchema = z
  .object({
    workspaces: z.array(adminWorkspaceSchema).openapi({
      description: "Workspaces on this page, newest first.",
    }),
    total: z.number().int().openapi({
      description:
        "Number of workspaces matching the search, across all pages.",
      example: 3,
    }),
  })
  .openapi("AdminWorkspaceList", { description: "One page of workspaces." });

export const adminWorkspaceMemberSchema = z
  .object({
    userId: z.string().openapi({
      description: "ID of the member's user account.",
      example: "vpptt8t3d7ft91y45poatb3p",
    }),
    name: z.string().openapi({
      description: "Display name of the member.",
      example: "Grace Hopper",
    }),
    email: z.string().openapi({
      description: "Email address of the member.",
      example: "grace@example.com",
    }),
    image: z.string().nullable().openapi({
      description:
        "URL or API path of the member's profile picture, or null when they have none.",
      example: null,
    }),
    role: z.string().openapi({
      description:
        "Workspace role: `owner`, `admin`, `member`, `collaborator`, `viewer`, or a custom role name.",
      example: "member",
    }),
    joinedAt: isoTimestamp.openapi({
      description: "Time the user joined the workspace, in UTC.",
      example: "2026-09-15T13:20:00.000Z",
    }),
  })
  .openapi("AdminWorkspaceMember", {
    description: "A member of a workspace and their role.",
  });

export const adminWorkspaceMemberListSchema = z
  .array(adminWorkspaceMemberSchema)
  .openapi({
    description: "Every member of the workspace, earliest to join first.",
  });

export const adminWorkspaceRoleListSchema = z.array(z.string()).openapi({
  description:
    "Role names an administrator can assign in the workspace: `viewer`, `collaborator`, `member` and `admin`, then the workspace's custom roles in alphabetical order. `owner` is never included.",
  example: ["viewer", "collaborator", "member", "admin", "designer"],
});

export const adminAuditLogEntrySchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the audit log entry.",
      example: "uytnprmbr8mey08ra7pb28qm",
    }),
    createdAt: isoTimestamp.openapi({
      description: "Time the action happened, in UTC.",
      example: "2026-11-30T14:22:05.000Z",
    }),
    action: z.string().openapi({
      description:
        "Dotted action name in the form `<category>.<verb>`, for example `user.role_changed` or `workspace.archived`.",
      example: "user.role_changed",
    }),
    actor: z
      .object({
        id: z.string().nullable().openapi({
          description:
            "ID of the user who performed the action. Null when that account was deleted.",
          example: "vpptt8t3d7ft91y45poatb3p",
        }),
        name: z.string().nullable().openapi({
          description:
            "Name of the actor when the action happened, or null when unknown.",
          example: "Grace Hopper",
        }),
        email: z.string().nullable().openapi({
          description:
            "Email address of the actor when the action happened, or null when unknown.",
          example: "grace@example.com",
        }),
      })
      .openapi({ description: "User who performed the action." }),
    targetType: z.string().openapi({
      description:
        "Kind of target the action was about, such as `user`, `workspace`, `role`, `webhook` or `instance`.",
      example: "user",
    }),
    targetId: z.string().nullable().openapi({
      description:
        "ID of the target, or null when the action has no single target, such as a settings change.",
      example: "dvbh5d4ue1zvi3duyefsoqma",
    }),
    targetLabel: z.string().nullable().openapi({
      description:
        "Name or email of the target when the action happened, kept after the target is renamed or deleted. Null when not recorded.",
      example: "ada@example.com",
    }),
    metadata: z
      .record(z.string(), z.unknown())
      .nullable()
      .openapi({
        description:
          "Action-specific details, such as the old and new role for `user.role_changed`. Never contains passwords, tokens, reset links or API key values. Null when the action has none.",
        example: { from: "user", to: "support" },
      }),
    ipAddress: z.string().nullable().openapi({
      description:
        "IP address the request came from, or null when it was not known.",
      example: "203.0.113.24",
    }),
    userAgent: z.string().nullable().openapi({
      description:
        "User agent of the request, cut to 512 characters, or null when it was not known.",
      example:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
    }),
    workspaceId: z.string().nullable().openapi({
      description:
        "Workspace id for workspace-scoped actions, or null for instance-wide actions.",
    }),
  })
  .openapi("AdminAuditLogEntry", {
    description: "One recorded administrative action.",
  });

export const adminAuditLogSchema = z
  .object({
    entries: z.array(adminAuditLogEntrySchema).openapi({
      description: "Entries on this page, newest first.",
    }),
    total: z.number().int().openapi({
      description: "Number of entries matching the filters, across all pages.",
      example: 318,
    }),
  })
  .openapi("AdminAuditLog", { description: "One page of audit log entries." });

export const createdAdminUserSchema = z
  .object({
    user: adminUserSchema,
    passwordSetupEmail: z
      .enum(["sent", "failed", "not_configured", "not_needed"])
      .openapi({
        description:
          "Whether the link to choose a password was emailed. `sent`: the mail server accepted it. `failed`: sending failed, so send a password reset email later. `not_configured`: email delivery is not set up. `not_needed`: the account is for single sign-on and has no password. The link itself is never returned.",
        example: "sent",
      }),
  })
  .openapi("CreatedAdminUser", {
    description:
      "A newly created user and whether their password link was sent.",
  });

export const adminEmailSentSchema = z
  .object({
    sent: z.literal(true).openapi({
      description: "Always `true`: the mail server accepted the email.",
    }),
  })
  .openapi("AdminEmailSent", {
    description: "Confirmation that an email was sent.",
  });

export const adminEmailVerifiedSchema = z
  .object({
    emailVerified: z.literal(true).openapi({
      description:
        "Always `true`: the address is verified, whether or not it already was.",
    }),
  })
  .openapi("AdminEmailVerified", {
    description: "Confirmation that the user's email address is verified.",
  });

export const adminUserAvatarSchema = z
  .object({
    image: z.string().openapi({
      description:
        "Path of the user's new profile picture, relative to the API origin.",
      example: "/api/user/avatar/yodwh0iimi26g59fib7eqzer",
    }),
  })
  .openapi("AdminUserAvatar", {
    description: "The user's new profile picture.",
  });

export const adminUserAvatarRemovedSchema = z
  .object({
    removed: z.boolean().openapi({
      description:
        "Whether a picture was removed. False when the user had no picture to remove.",
      example: true,
    }),
  })
  .openapi("AdminUserAvatarRemoved", {
    description: "Result of removing a user's profile picture.",
  });
