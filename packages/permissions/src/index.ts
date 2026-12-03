import { createAccessControl } from "better-auth/plugins/access";
import {
  adminAc,
  defaultStatements,
  memberAc,
  ownerAc,
} from "better-auth/plugins/organization/access";

export const statement = {
  ...defaultStatements,
  project: ["create", "read", "update", "delete", "share"],
  task: ["create", "read", "update", "delete", "assign", "comment"],
  label: ["create", "read", "update", "delete"],
  workspace: ["read", "update", "delete", "manage_settings"],
  shared_item: ["read", "comment"],
  // view_revenue: customer revenue (company MRR and the revenue of a request's companies).
  // comment_internal: internal notes and @mentions without customer-facing reply access (#328).
  quills: [
    "read",
    "create",
    "update",
    "delete",
    "manage_settings",
    "view_revenue",
    "comment_internal",
  ],
} as const;

export const ac = createAccessControl(statement);

/**
 * Static, immutable, default-deny free-seat role (#94).
 * Grants ZERO broad workspace/project/task/label/quills read permissions;
 * access is exclusively opt-in per explicitly shared Kaneo task or Quills item.
 */
export const limited_collaborator = ac.newRole({
  shared_item: ["read", "comment"],
});

export const viewer = ac.newRole({
  ...memberAc.statements,
  project: ["read"],
  task: ["read"],
  label: ["read"],
  workspace: ["read"],
  quills: ["read"],
});

export const collaborator = ac.newRole({
  ...memberAc.statements,
  project: ["read"],
  task: ["read"],
  label: ["read"],
  workspace: ["read"],
  quills: ["read", "comment_internal"],
});

export const member = ac.newRole({
  ...memberAc.statements,
  project: ["create", "read"],
  task: ["create", "read", "update"],
  label: ["create", "read", "update", "delete"],
  workspace: ["read"],
  quills: ["read", "create", "update", "view_revenue", "comment_internal"],
});

export const admin = ac.newRole({
  ...adminAc.statements,
  project: ["create", "read", "update", "delete", "share"],
  task: ["create", "read", "update", "delete", "assign"],
  label: ["create", "read", "update", "delete"],
  workspace: ["read", "update", "manage_settings"],
  quills: [
    "read",
    "create",
    "update",
    "delete",
    "manage_settings",
    "view_revenue",
    "comment_internal",
  ],
});

export const owner = ac.newRole({
  ...ownerAc.statements,
  project: ["create", "read", "update", "delete", "share"],
  task: ["create", "read", "update", "delete", "assign"],
  label: ["create", "read", "update", "delete"],
  workspace: ["read", "update", "delete", "manage_settings"],
  quills: [
    "read",
    "create",
    "update",
    "delete",
    "manage_settings",
    "view_revenue",
    "comment_internal",
  ],
});

export const builtInRoles = {
  limited_collaborator,
  viewer,
  collaborator,
  member,
  admin,
  owner,
} as const;

export type BuiltInRoleName = keyof typeof builtInRoles;

/** Static immutable roles that stay compiled on better-auth and are never seeded into workspace_role. */
export const STATIC_ROLE_NAMES = ["owner", "limited_collaborator"] as const;
export type StaticRoleName = (typeof STATIC_ROLE_NAMES)[number];

export function isStaticRole(role: string): boolean {
  return (STATIC_ROLE_NAMES as readonly string[]).includes(
    role.trim().toLowerCase(),
  );
}

export function isLimitedCollaboratorRole(role: string): boolean {
  return role
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .includes("limited_collaborator");
}

/** Roles that never count as paid billing seats on any plan (#328, #94). */
export const FREE_SEAT_ROLES = [
  "viewer",
  "collaborator",
  "limited_collaborator",
] as const;
export type FreeSeatRoleName = (typeof FREE_SEAT_ROLES)[number];

export function isFreeSeatRole(role: string): boolean {
  return (FREE_SEAT_ROLES as readonly string[]).includes(
    role.trim().toLowerCase(),
  );
}

// Default-role names that the API seeds per workspace. These ARE editable in
// the UI (their permissions live as rows in `workspace_role`), but their names
// are reserved and the rows are auto-created on workspace creation /
// backfilled at boot. `owner` and `limited_collaborator` stay true static
// immutable roles on the better-auth side.
export const DEFAULT_ROLE_NAMES = [
  "viewer",
  "collaborator",
  "member",
  "admin",
] as const;
export type DefaultRoleName = (typeof DEFAULT_ROLE_NAMES)[number];

function toMutablePayload(
  statements: Record<string, readonly string[]>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [resource, actions] of Object.entries(statements)) {
    out[resource] = [...actions];
  }
  return out;
}

// Plain JSON-serializable permission payloads for the seeded default roles.
// Mirrors each role's `.statements` (including better-auth's organization/
// member/team/invitation/ac defaults) so a workspace_role row that uses one
// of these has parity with the prior static definition.
export const defaultRolePayloads: Record<
  DefaultRoleName,
  Record<string, string[]>
> = {
  viewer: toMutablePayload(viewer.statements),
  collaborator: toMutablePayload(collaborator.statements),
  member: toMutablePayload(member.statements),
  admin: toMutablePayload(admin.statements),
};

export {
  WORKSPACE_CAPABILITY_NAMES,
  type WorkspaceCapability,
  workspaceCapabilities,
} from "./capabilities.js";

export {
  BUILT_IN_INSTANCE_ROLES,
  type BuiltInInstanceRole,
  CUSTOM_ROLE_PERMISSIONS,
  type CustomRolePermission,
  INSTANCE_PERMISSIONS,
  INSTANCE_ROLE_NAME_PATTERN,
  type InstancePermission,
  isBuiltInInstanceRole,
  isCustomRolePermission,
  isInstancePermission,
  parseInstanceRoles,
} from "./instance.js";
