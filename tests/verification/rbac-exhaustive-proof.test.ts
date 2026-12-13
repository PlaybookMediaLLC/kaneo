import {
  type BuiltInRoleName,
  builtInRoles,
  DEFAULT_ROLE_NAMES,
  defaultRolePayloads,
  FREE_SEAT_ROLES,
  isFreeSeatRole,
  isLimitedCollaboratorRole,
  isStaticRole,
  statement,
} from "../../packages/permissions/src/index";
import { describe, expect, it } from "vite-plus/test";
import {
  roleAllows,
  rolesAllow,
} from "../../apps/api/src/utils/role-permissions";

const ALL_RESOURCES = Object.keys(statement) as Array<keyof typeof statement>;
const ALL_BUILT_IN_NAMES = Object.keys(builtInRoles) as BuiltInRoleName[];

function enumerateAtomicPermissions(): Array<{
  resource: string;
  action: string;
}> {
  const pairs: Array<{ resource: string; action: string }> = [];
  for (const resource of ALL_RESOURCES) {
    for (const action of statement[resource]) {
      pairs.push({ resource, action });
    }
  }
  return pairs;
}

describe("Exhaustive RBAC & Permission Matrix Proof (ADR-005 / INV-01 / INV-02)", () => {
  const atomicPermissions = enumerateAtomicPermissions();

  it("proves limited_collaborator grants ZERO broad workspace/project/task/label/quills permissions", () => {
    const allowed: string[] = [];
    for (const { resource, action } of atomicPermissions) {
      if (roleAllows("limited_collaborator", null, { [resource]: [action] })) {
        allowed.push(`${resource}:${action}`);
      }
    }
    expect(allowed.sort()).toEqual(["shared_item:comment", "shared_item:read"]);
    expect(isLimitedCollaboratorRole("limited_collaborator")).toBe(true);
    expect(isStaticRole("limited_collaborator")).toBe(true);
    expect(isFreeSeatRole("limited_collaborator")).toBe(true);
  });

  it("proves strict monotonic hierarchy across viewer <= collaborator <= member <= admin <= owner on domain resources", () => {
    const hierarchy: BuiltInRoleName[] = [
      "viewer",
      "collaborator",
      "member",
      "admin",
      "owner",
    ];
    for (let i = 0; i < hierarchy.length - 1; i += 1) {
      const lower = hierarchy[i]!;
      const higher = hierarchy[i + 1]!;
      for (const { resource, action } of atomicPermissions) {
        if (resource === "shared_item") continue;
        const lowerHas = roleAllows(lower, null, { [resource]: [action] });
        const higherHas = roleAllows(higher, null, { [resource]: [action] });
        if (lowerHas) {
          expect(
            higherHas,
            `Monotonicity broken: ${lower} has ${resource}:${action} but ${higher} does not`,
          ).toBe(true);
        }
      }
    }
  });

  it("proves FREE_SEAT_ROLES can never mutate projects, tasks, labels, workspace settings, or quills posts/settings", () => {
    const forbiddenWriteResources = [
      "project",
      "task",
      "label",
      "workspace",
      "quills",
    ];
    const forbiddenActions = [
      "create",
      "update",
      "delete",
      "assign",
      "share",
      "manage_settings",
      "view_revenue",
    ];

    for (const role of FREE_SEAT_ROLES) {
      for (const resource of forbiddenWriteResources) {
        for (const action of forbiddenActions) {
          expect(
            roleAllows(role, null, { [resource]: [action] }),
            `Free-seat role "${role}" must NEVER hold ${resource}:${action}`,
          ).toBe(false);
        }
      }
    }
  });

  it("proves only owner can delete a workspace across every built-in role", () => {
    for (const role of ALL_BUILT_IN_NAMES) {
      const canDeleteWs = roleAllows(role, null, { workspace: ["delete"] });
      expect(canDeleteWs).toBe(role === "owner");
    }
  });

  it("proves defaultRolePayloads has exact 1:1 parity with compiled built-in roles", () => {
    for (const role of DEFAULT_ROLE_NAMES) {
      const serialized = JSON.stringify(defaultRolePayloads[role]);
      for (const { resource, action } of atomicPermissions) {
        const compiled = roleAllows(role, null, { [resource]: [action] });
        const seeded = roleAllows(role, serialized, { [resource]: [action] });
        expect(
          seeded,
          `Parity mismatch on ${role} for ${resource}:${action}`,
        ).toBe(compiled);
      }
    }
  });

  it("proves malformed or unknown stored permission JSON fails closed without escalating privileges", () => {
    const malformedPayloads = [
      "",
      "{",
      "null",
      "[]",
      "123",
      JSON.stringify({ workspace: "delete" }),
      JSON.stringify({ workspace: [123, null, true] }),
    ];
    for (const payload of malformedPayloads) {
      expect(
        roleAllows("nonexistent_custom_role", payload, {
          workspace: ["read"],
        }),
      ).toBe(false);
      expect(
        rolesAllow(
          ["nonexistent_custom_role"],
          [{ role: "nonexistent_custom_role", permission: payload }],
          { workspace: ["delete"] },
        ),
      ).toBe(false);
    }
  });
});
