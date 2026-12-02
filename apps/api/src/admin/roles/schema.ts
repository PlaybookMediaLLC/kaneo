import {
  CUSTOM_ROLE_PERMISSIONS,
  INSTANCE_PERMISSIONS,
  INSTANCE_ROLE_NAME_PATTERN,
} from "@kaneo/permissions";
import { z } from "../../openapi";

const permissionList = z
  .array(z.enum(CUSTOM_ROLE_PERMISSIONS))
  .max(CUSTOM_ROLE_PERMISSIONS.length * 2)
  .transform((permissions) =>
    CUSTOM_ROLE_PERMISSIONS.filter((permission) =>
      permissions.includes(permission),
    ),
  )
  .openapi({
    description:
      "Instance permissions the role grants. Duplicates are removed and the list is stored in a fixed order. `roles:manage` belongs to the built-in admin role only.",
    example: ["users:read", "users:credentials", "audit:read"],
  });

export const instanceRoleBody = z.object({
  name: z
    .string()
    .regex(
      INSTANCE_ROLE_NAME_PATTERN,
      "Use 2-32 lowercase letters, digits, or hyphens, starting with a letter",
    )
    .openapi({
      description:
        "Name of the role: 2 to 32 lowercase letters, digits and hyphens, starting with a letter. `admin` and `user` are reserved.",
      example: "support",
    }),
  permissions: permissionList,
});

export const instanceRoleParam = z.object({
  roleId: z.string().min(1).openapi({
    description: "ID of the custom instance role.",
    example: "lwsddfbnw8ypo2y9nfsqay3p",
  }),
});

const isoTimestamp = z.string().openapi({ format: "date-time" });

const permissionDescription =
  "Instance permissions. `users:*` cover reading, creating, updating, deactivating and deleting users and managing their credentials, sessions and API keys; `workspaces:*` cover reading, managing members, archiving and deleting workspaces; `audit:read` reads the audit log; `system:read` reads system status and sends test emails; `instance:settings` changes instance settings, providers and webhooks; `roles:manage` manages custom roles.";

export const instanceRoleSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the role.",
      example: "lwsddfbnw8ypo2y9nfsqay3p",
    }),
    name: z.string().openapi({
      description: "Name of the role, used to assign it to users.",
      example: "support",
    }),
    permissions: z.array(z.enum(CUSTOM_ROLE_PERMISSIONS)).openapi({
      description: `Permissions the role grants. ${permissionDescription}`,
      example: ["users:read", "users:credentials", "audit:read"],
    }),
    userCount: z.number().int().openapi({
      description: "Number of users who currently have this role.",
      example: 3,
    }),
    createdAt: isoTimestamp.openapi({
      description: "Time the role was created, in UTC.",
      example: "2026-10-01T09:00:00.000Z",
    }),
    updatedAt: isoTimestamp.openapi({
      description: "Time the role was last changed, in UTC.",
      example: "2026-11-12T15:30:00.000Z",
    }),
  })
  .openapi("InstanceRole", {
    description: "A custom instance role and the permissions it grants.",
  });

export const instanceRoleListSchema = z
  .object({
    roles: z.array(instanceRoleSchema).openapi({
      description: "Custom instance roles in alphabetical order by name.",
    }),
  })
  .openapi("InstanceRoleList", { description: "The custom instance roles." });

export const deletedInstanceRoleSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the deleted role.",
      example: "lwsddfbnw8ypo2y9nfsqay3p",
    }),
  })
  .openapi("DeletedInstanceRole", {
    description: "The role that was deleted.",
  });

export const instanceAccessSchema = z
  .object({
    permissions: z.array(z.enum(INSTANCE_PERMISSIONS)).openapi({
      description: `Instance permissions the caller's roles grant. Every permission for the built-in \`admin\` role; empty for users with only the \`user\` role. ${permissionDescription}`,
      example: ["users:read", "audit:read"],
    }),
  })
  .openapi("InstanceAccess", {
    description: "The instance permissions of the signed-in user.",
  });
