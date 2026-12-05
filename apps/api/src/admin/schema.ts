import { pagingNumber, z } from "../openapi";

export const listAdminUsersQuery = z.object({
  search: z.string().max(200).optional().openapi({
    description:
      "Text matched case-insensitively against any part of the user's name or email. Leading and trailing spaces are ignored; omit it to list every user.",
    example: "ada",
  }),
  status: z.enum(["active", "deactivated"]).optional().openapi({
    description:
      "Account status filter: `active` for users who can sign in, `deactivated` for users an administrator has blocked. Omit it for both. A ban that has expired counts as active.",
    example: "active",
  }),
  role: z.string().min(1).max(64).optional().openapi({
    description:
      "Instance role filter: `admin`, a custom role name, or `user` for everyone without an administrator or custom role. Omit it for every role.",
    example: "admin",
  }),
  emailVerified: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional()
    .openapi({
      type: "string",
      enum: ["true", "false"],
      description:
        "Email verification filter: `true` for users whose email is verified, `false` for users whose email is not. Omit it for both.",
      example: "false",
    }),
  page: pagingNumber(1, 1_000_000, 1).openapi({
    description: "Page number, starting at 1. Defaults to 1.",
    example: 1,
  }),
  limit: pagingNumber(1, 100, 20).openapi({
    description: "Number of users per page, from 1 to 100. Defaults to 20.",
    example: 20,
  }),
});

export const listAdminWorkspacesQuery = z.object({
  search: z.string().max(200).optional().openapi({
    description:
      "Text matched case-insensitively against any part of the workspace name or slug. Leading and trailing spaces are ignored; omit it to list every workspace.",
    example: "acme",
  }),
  page: pagingNumber(1, 1_000_000, 1).openapi({
    description: "Page number, starting at 1. Defaults to 1.",
    example: 1,
  }),
  limit: pagingNumber(1, 100, 20).openapi({
    description:
      "Number of workspaces per page, from 1 to 100. Defaults to 20.",
    example: 20,
  }),
});

const workspaceId = z.string().openapi({
  description: "ID of the workspace.",
  example: "cfklow33tpuxgpxko9nxqllg",
});

export const adminWorkspaceParam = z.object({ workspaceId });

export const adminWorkspaceMemberParam = z.object({
  workspaceId,
  userId: z.string().openapi({
    description: "ID of the member's user account.",
    example: "vpptt8t3d7ft91y45poatb3p",
  }),
});

const assignableRole = z.string().min(1).max(100).openapi({
  description:
    "Workspace role to give the member: a built-in role (`viewer`, `collaborator`, `member` or `admin`) or the name of one of the workspace's custom roles. `owner` and comma-separated lists are rejected; use the ownership transfer to make someone the owner.",
  example: "member",
});

export const addAdminWorkspaceMemberBody = z.object({
  userId: z.string().min(1).openapi({
    description: "ID of an existing user to add to the workspace.",
    example: "vpptt8t3d7ft91y45poatb3p",
  }),
  role: assignableRole,
});

export const updateAdminWorkspaceMemberRoleBody = z.object({
  role: assignableRole,
});

export const transferAdminWorkspaceOwnershipBody = z.object({
  userId: z.string().min(1).openapi({
    description:
      "ID of an existing member who becomes the only owner. Previous owners become admins.",
    example: "dvbh5d4ue1zvi3duyefsoqma",
  }),
});

export const listAdminAuditLogQuery = z.object({
  action: z
    .string()
    .max(100)
    .regex(/^[a-z_]+(\.[a-z_]+)?$/, "Expected an action or action category")
    .optional()
    .openapi({
      description:
        "Action filter: an exact action such as `user.deleted`, or a category such as `user` to match every `user.*` action.",
      example: "user",
    }),
  actorId: z.string().max(200).optional().openapi({
    description: "ID of the user who performed the action.",
    example: "vpptt8t3d7ft91y45poatb3p",
  }),
  targetType: z.string().max(100).optional().openapi({
    description:
      "Kind of target the action was about, such as `user`, `workspace`, `role`, `webhook` or `instance`.",
    example: "user",
  }),
  targetId: z.string().max(200).optional().openapi({
    description: "ID of the target the action was about, such as a user ID.",
    example: "dvbh5d4ue1zvi3duyefsoqma",
  }),
  page: pagingNumber(1, 1_000_000, 1).openapi({
    description: "Page number, starting at 1. Defaults to 1.",
    example: 1,
  }),
  limit: pagingNumber(1, 100, 25).openapi({
    description: "Number of entries per page, from 1 to 100. Defaults to 25.",
    example: 25,
  }),
  workspaceId: z.string().max(200).optional().openapi({
    description: "Only entries scoped to this workspace id.",
  }),
});

export const adminUserParam = z.object({
  userId: z.string().min(1).openapi({
    description: "ID of the user.",
    example: "dvbh5d4ue1zvi3duyefsoqma",
  }),
});

const instanceRoleName = z.string().min(1).max(64).openapi({
  description:
    "Instance role: `admin` administers the instance, `user` has no instance permissions, or the name of a custom role. Only administrators can assign `admin`, and nobody can assign a role with permissions they don't have.",
  example: "support",
});

export const createAdminUserBody = z.object({
  name: z.string().trim().min(1).max(200).openapi({
    description:
      "Display name of the new user. Surrounding spaces are removed.",
    example: "Ada Lovelace",
  }),
  email: z.email().max(254).openapi({
    description:
      "Email address of the new user, stored in lowercase. They sign in with it and receive their password link there. Must not belong to another user.",
    example: "ada@example.com",
  }),
  role: instanceRoleName.optional().openapi({
    description:
      "Instance role of the new user, with the same rules as for updates. Defaults to the instance's default role for new users.",
    example: "user",
  }),
});

export const updateAdminUserBody = z
  .object({
    name: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "New display name. Surrounding spaces are removed. Rejected when the identity provider manages the user's name.",
      example: "Ada King",
    }),
    email: z.email().max(254).optional().openapi({
      description:
        "New email address. Changing it marks the email as unverified until the user confirms it. It can't belong to another user.",
      example: "ada.king@example.com",
    }),
    role: instanceRoleName.optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: "Nothing to update",
  })
  .openapi({
    description:
      "Fields to change. Send at least one; omitted fields keep their value.",
  });
