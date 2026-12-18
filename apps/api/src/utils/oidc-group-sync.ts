import { and, desc, eq, isNull, sql } from "drizzle-orm";
import db from "../database";
import {
  oidcGroupRoleMappingTable,
  workspaceRoleTable,
  workspaceTable,
  workspaceUserTable,
} from "../database/schema";
import { clearMemberProjectAccess } from "../project-access/clear-member-project-access";
import { isOwnerRole } from "../project-access/is-owner-role";
import { clearMemberItemShares } from "../workspace-members/clear-member-item-shares";
import { cancelPendingOwnershipTransfersForUser } from "../workspace/ownership-transfer-helpers";
import { revokeWorkspaceRoleChange } from "../ws";

const BUILTIN_ASSIGNABLE_ROLES = new Set([
  "admin",
  "member",
  "viewer",
  "limited_collaborator",
]);
const RESTRICTED_ROLES = new Set(["limited_collaborator", "viewer"]);

/** Extracts normalized OIDC group names from a standard `groups` / `roles` IdP claim. */
export function extractOidcGroups(
  profile: Record<string, unknown>,
  claimName = "groups",
): string[] {
  const raw = profile[claimName];
  if (Array.isArray(raw)) {
    return [
      ...new Set(
        raw
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];
  }
  if (typeof raw === "string") {
    return [
      ...new Set(
        raw
          .split(/[,\s]+/)
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];
  }
  return [];
}

/**
 * Pure role resolution helper for OIDC group -> Kaneo workspace role mapping (#306).
 * Picks the highest-priority matching group mapping, or returns `fallbackRole`
 * when the user does not belong to any mapped group.
 */
export function resolveOidcMappedRole(
  userGroups: readonly string[],
  mappings: ReadonlyArray<{
    groupName: string;
    role: string;
    priority: number;
  }>,
  fallbackRole = "member",
): string {
  const groupSet = new Set(userGroups.map((g) => g.toLowerCase()));
  const matched = mappings
    .filter((m) => groupSet.has(m.groupName.toLowerCase()))
    .sort((a, b) => b.priority - a.priority);
  return matched[0]?.role ?? fallbackRole;
}

async function isValidWorkspaceRole(
  workspaceId: string,
  role: string,
): Promise<boolean> {
  if (!role || role.includes(",") || isOwnerRole(role)) return false;
  if (BUILTIN_ASSIGNABLE_ROLES.has(role)) return true;
  const [custom] = await db
    .select({ id: workspaceRoleTable.id })
    .from(workspaceRoleTable)
    .where(
      and(
        eq(workspaceRoleTable.workspaceId, workspaceId),
        eq(workspaceRoleTable.role, role),
      ),
    )
    .limit(1);
  return Boolean(custom);
}

async function applyRoleTransition(args: {
  workspaceId: string;
  userId: string;
  previousRole: string;
  nextRole: string;
}): Promise<boolean> {
  const { workspaceId, userId, previousRole, nextRole } = args;
  const updated = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`oidc-role:${workspaceId}`}))`,
    );
    if (isOwnerRole(previousRole)) {
      const members = await tx
        .select({ role: workspaceUserTable.role })
        .from(workspaceUserTable)
        .where(eq(workspaceUserTable.workspaceId, workspaceId));
      if (members.filter((m) => isOwnerRole(m.role)).length <= 1) return false;
    }
    await tx
      .update(workspaceUserTable)
      .set({ role: nextRole })
      .where(
        and(
          eq(workspaceUserTable.workspaceId, workspaceId),
          eq(workspaceUserTable.userId, userId),
        ),
      );
    if (nextRole === "limited_collaborator") {
      await clearMemberProjectAccess(workspaceId, userId, tx);
    }
    return true;
  });
  if (updated && previousRole === "limited_collaborator") {
    await clearMemberItemShares(workspaceId, userId);
  }
  return updated;
}

/**
 * Reconciles a user's workspace roles against configured `oidc_group_role_mapping` rules on OIDC
 * sign-in (#306). Supports promotion and demotion while:
 * - Never escalating restricted roles (`limited_collaborator`, `viewer`) via unmapped fallback
 * - Skipping archived workspaces and invalid target roles
 * - Serializing sole-owner protection via a per-workspace advisory lock
 * - Running role-transition cleanup hooks and publishing immediate WS revocation.
 */
export async function reconcileOidcGroupRoles(
  userId: string,
  userGroups: readonly string[],
): Promise<
  Array<{ workspaceId: string; previousRole: string; nextRole: string }>
> {
  const memberships = await db
    .select({
      workspaceId: workspaceUserTable.workspaceId,
      role: workspaceUserTable.role,
    })
    .from(workspaceUserTable)
    .innerJoin(
      workspaceTable,
      eq(workspaceTable.id, workspaceUserTable.workspaceId),
    )
    .where(
      and(
        eq(workspaceUserTable.userId, userId),
        isNull(workspaceTable.archivedAt),
      ),
    );

  const changes: Array<{
    workspaceId: string;
    previousRole: string;
    nextRole: string;
  }> = [];

  for (const membership of memberships) {
    const mappings = await db
      .select({
        groupName: oidcGroupRoleMappingTable.groupName,
        role: oidcGroupRoleMappingTable.role,
        priority: oidcGroupRoleMappingTable.priority,
      })
      .from(oidcGroupRoleMappingTable)
      .where(eq(oidcGroupRoleMappingTable.workspaceId, membership.workspaceId))
      .orderBy(desc(oidcGroupRoleMappingTable.priority));

    if (mappings.length === 0) continue;

    // Never silently escalate restricted roles (limited_collaborator / viewer) when unmapped.
    const fallback = RESTRICTED_ROLES.has(membership.role)
      ? membership.role
      : "member";
    const nextRole = resolveOidcMappedRole(userGroups, mappings, fallback);
    if (nextRole === membership.role) continue;
    if (!(await isValidWorkspaceRole(membership.workspaceId, nextRole))) {
      continue;
    }
    const applied = await applyRoleTransition({
      workspaceId: membership.workspaceId,
      userId,
      previousRole: membership.role,
      nextRole,
    });
    if (!applied) continue;

    await revokeWorkspaceRoleChange(userId, membership.workspaceId);
    await cancelPendingOwnershipTransfersForUser(
      db,
      membership.workspaceId,
      userId,
    );
    changes.push({
      workspaceId: membership.workspaceId,
      previousRole: membership.role,
      nextRole,
    });
  }

  return changes;
}
