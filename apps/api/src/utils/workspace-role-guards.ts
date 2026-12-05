import {
  DEFAULT_ROLE_NAMES,
  isLimitedCollaboratorRole,
  isStaticRole,
  statement,
} from "@kaneo/permissions";
import { APIError, isAPIError } from "better-auth/api";
import { and, eq, sql } from "drizzle-orm";
import db, { schema } from "../database";
import { revokeWorkspaceRoleChange } from "../ws";
import { splitRoles } from "./split-roles";

type RoleGuardCtx = {
  path?: string;
  body?: Record<string, unknown>;
  context?: object & { returned?: unknown };
};

const pendingRoleTargets = new WeakMap<
  object,
  { workspaceId: string; roleName: string }
>();

const RESERVED_ROLES = new Set<string>([
  ...DEFAULT_ROLE_NAMES,
  "owner",
  "limited_collaborator",
]);

function normalizeRoleInput(input: unknown): string[] {
  if (typeof input === "string") return splitRoles(input);
  if (Array.isArray(input)) {
    return input
      .filter((v): v is string => typeof v === "string")
      .flatMap(splitRoles);
  }
  return [];
}

/** Validate permission statement object against compiled @kaneo/permissions statement. */
export function assertValidRolePermissions(permission: unknown): void {
  if (
    typeof permission !== "object" ||
    permission === null ||
    Array.isArray(permission)
  ) {
    throw new APIError("BAD_REQUEST", {
      code: "INVALID_ROLE_PERMISSIONS",
      message: "Role permissions must be a non-empty object.",
    });
  }
  const known = statement as Record<string, readonly string[]>;
  let actionCount = 0;
  for (const [resource, actions] of Object.entries(permission)) {
    const allowed = known[resource];
    if (!allowed || !Array.isArray(actions)) {
      throw new APIError("BAD_REQUEST", {
        code: "INVALID_ROLE_PERMISSIONS",
        message: `Unknown permission resource "${resource}".`,
      });
    }
    for (const action of actions) {
      if (typeof action !== "string" || !allowed.includes(action)) {
        throw new APIError("BAD_REQUEST", {
          code: "INVALID_ROLE_PERMISSIONS",
          message: `Unknown permission action "${String(action)}" for "${resource}".`,
        });
      }
      actionCount += 1;
    }
  }
  if (actionCount === 0) {
    throw new APIError("BAD_REQUEST", {
      code: "EMPTY_ROLE_PERMISSIONS",
      message: "A custom role must grant at least one permission.",
    });
  }
}

/** Reject mixing limited_collaborator with any other role, and reject owner assignment via invite/update-member-role. */
export function assertValidRoleAssignment(
  roleInput: unknown,
  options: { allowOwner?: boolean } = {},
): void {
  const roles = normalizeRoleInput(roleInput).map((r) => r.toLowerCase());
  if (roles.length === 0) return;
  if (roles.includes("limited_collaborator") && roles.length > 1) {
    throw new APIError("BAD_REQUEST", {
      code: "LIMITED_COLLABORATOR_EXCLUSIVE",
      message: "limited_collaborator cannot be combined with other roles.",
    });
  }
  if (!options.allowOwner && roles.includes("owner")) {
    throw new APIError("FORBIDDEN", {
      code: "OWNERSHIP_TRANSFER_REQUIRED",
      message:
        "Workspace ownership must be changed through the two-step ownership transfer flow.",
    });
  }
}

/** Block direct update-member-role mutations when target member currently holds owner role. */
export async function assertMemberRoleUpdateAllowed(
  workspaceId: string | undefined,
  memberId: unknown,
  requestedRole: unknown,
): Promise<void> {
  assertValidRoleAssignment(requestedRole, { allowOwner: false });
  if (!workspaceId || typeof memberId !== "string") return;
  const [target] = await db
    .select({ role: schema.workspaceUserTable.role })
    .from(schema.workspaceUserTable)
    .where(
      and(
        eq(schema.workspaceUserTable.id, memberId),
        eq(schema.workspaceUserTable.workspaceId, workspaceId),
      ),
    )
    .limit(1);
  if (
    target &&
    splitRoles(target.role)
      .map((r) => r.toLowerCase())
      .includes("owner")
  ) {
    throw new APIError("FORBIDDEN", {
      code: "OWNERSHIP_TRANSFER_REQUIRED",
      message:
        "Workspace ownership must be changed through the two-step ownership transfer flow.",
    });
  }
}

function memberHasRoleTokenCondition(lowerRole: string) {
  return sql`${lowerRole} = ANY(ARRAY(SELECT btrim(lower(tok)) FROM unnest(string_to_array(${schema.workspaceUserTable.role}, ',')) AS tok))`;
}

async function resolveWorkspaceRoleRow(
  workspaceId: string,
  roleId: unknown,
  roleName: unknown,
) {
  const trimmedName = typeof roleName === "string" ? roleName.trim() : "";
  const trimmedId = typeof roleId === "string" ? roleId.trim() : "";
  if (trimmedName && trimmedId) {
    throw new APIError("BAD_REQUEST", {
      code: "AMBIGUOUS_ROLE_SELECTOR",
      message: "Specify either roleId or roleName, not both.",
    });
  }
  if (!trimmedName && !trimmedId) return null;
  const filter = trimmedName
    ? eq(
        sql`lower(${schema.workspaceRoleTable.role})`,
        trimmedName.toLowerCase(),
      )
    : eq(schema.workspaceRoleTable.id, trimmedId);
  const [row] = await db
    .select({
      id: schema.workspaceRoleTable.id,
      role: schema.workspaceRoleTable.role,
    })
    .from(schema.workspaceRoleTable)
    .where(and(eq(schema.workspaceRoleTable.workspaceId, workspaceId), filter))
    .limit(1);
  return row ?? null;
}

function guardCreateRole(body: Record<string, unknown>): void {
  const rawName =
    typeof body.role === "string" ? body.role.trim().toLowerCase() : "";
  if (RESERVED_ROLES.has(rawName)) {
    throw new APIError("FORBIDDEN", {
      code: "BUILTIN_ROLE_IMMUTABLE",
      message: `Role "${rawName}" is a built-in role and cannot be created.`,
    });
  }
  if (body.permission !== undefined) {
    assertValidRolePermissions(body.permission);
  }
}

async function assertRoleRenameAllowed(
  workspaceId: string,
  existingRole: string,
  existingLower: string,
  nextRoleName: string,
): Promise<void> {
  const nextLower = nextRoleName.trim().toLowerCase();
  if (nextLower === existingLower) return;
  if (RESERVED_ROLES.has(existingLower) || RESERVED_ROLES.has(nextLower)) {
    throw new APIError("FORBIDDEN", {
      code: "BUILTIN_ROLE_IMMUTABLE",
      message: `Built-in role "${existingRole}" cannot be renamed.`,
    });
  }
  const [assigned] = await db
    .select({ id: schema.workspaceUserTable.id })
    .from(schema.workspaceUserTable)
    .where(
      and(
        eq(schema.workspaceUserTable.workspaceId, workspaceId),
        memberHasRoleTokenCondition(existingLower),
      ),
    )
    .limit(1);
  if (assigned) {
    throw new APIError("CONFLICT", {
      code: "ROLE_IN_USE",
      message:
        "Reassign members before renaming a custom role that is currently assigned.",
    });
  }
}

async function guardUpdateRole(
  workspaceId: string,
  existingRole: string,
  existingLower: string,
  body: Record<string, unknown>,
): Promise<void> {
  if (isStaticRole(existingLower)) {
    throw new APIError("FORBIDDEN", {
      code: "BUILTIN_ROLE_IMMUTABLE",
      message: `Static role "${existingRole}" cannot be modified.`,
    });
  }
  const data = (body.data ?? {}) as Record<string, unknown>;
  if (typeof data.roleName === "string") {
    await assertRoleRenameAllowed(
      workspaceId,
      existingRole,
      existingLower,
      data.roleName,
    );
  }
  if (data.permission !== undefined) {
    assertValidRolePermissions(data.permission);
  }
}

/** Protect built-in/static roles from deletion or renaming (closing roleId bypass) and validate custom role statements. */
export async function guardWorkspaceRoleMutationBefore(
  ctx: RoleGuardCtx,
  workspaceId: string | undefined,
): Promise<void> {
  if (!workspaceId || !ctx.body) return;
  if (ctx.path === "/organization/create-role") {
    guardCreateRole(ctx.body);
    return;
  }
  if (
    ctx.path !== "/organization/update-role" &&
    ctx.path !== "/organization/delete-role"
  ) {
    return;
  }

  const rawRoleName =
    typeof ctx.body.roleName === "string"
      ? ctx.body.roleName.trim().toLowerCase()
      : "";
  if (isStaticRole(rawRoleName)) {
    throw new APIError("FORBIDDEN", {
      code: "BUILTIN_ROLE_IMMUTABLE",
      message: `Static role "${rawRoleName}" cannot be modified or deleted.`,
    });
  }

  const existing = await resolveWorkspaceRoleRow(
    workspaceId,
    ctx.body.roleId,
    ctx.body.roleName,
  );
  if (!existing) return;

  const existingLower = existing.role.trim().toLowerCase();
  const contextKey = ctx.context ?? ctx;
  pendingRoleTargets.set(contextKey, { workspaceId, roleName: existing.role });

  if (ctx.path === "/organization/delete-role") {
    if (RESERVED_ROLES.has(existingLower)) {
      throw new APIError("FORBIDDEN", {
        code: "BUILTIN_ROLE_IMMUTABLE",
        message: `Built-in role "${existing.role}" cannot be deleted.`,
      });
    }
    return;
  }

  await guardUpdateRole(workspaceId, existing.role, existingLower, ctx.body);
}

/** Revoke active WebSocket connections for members holding an edited or deleted custom role. */
export async function revokeAffectedRoleMembersAfter(
  ctx: RoleGuardCtx,
): Promise<void> {
  if (
    ctx.path !== "/organization/update-role" &&
    ctx.path !== "/organization/delete-role"
  ) {
    return;
  }
  const contextKey = ctx.context ?? ctx;
  const target = pendingRoleTargets.get(contextKey);
  pendingRoleTargets.delete(contextKey);
  if (!target || isAPIError(ctx.context?.returned)) return;
  const targetLower = target.roleName.trim().toLowerCase();
  const members = await db
    .select({ userId: schema.workspaceUserTable.userId })
    .from(schema.workspaceUserTable)
    .where(
      and(
        eq(schema.workspaceUserTable.workspaceId, target.workspaceId),
        memberHasRoleTokenCondition(targetLower),
      ),
    );
  await Promise.all(
    members.map((m) => revokeWorkspaceRoleChange(m.userId, target.workspaceId)),
  );
}

/** Check if a comma-separated member role string is exclusively limited_collaborator. */
export function hasLimitedCollaboratorOnly(
  role: string | null | undefined,
): boolean {
  return Boolean(role && isLimitedCollaboratorRole(role));
}
