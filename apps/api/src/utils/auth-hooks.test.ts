import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getSessionFromCtx: vi.fn(),
  recordAdminAction: vi.fn(),
  revokeWorkspaceRoleChange: vi.fn(),
  selectRows: [] as unknown[][],
}));

vi.mock("better-auth/api", async (original) => ({
  ...(await original<typeof import("better-auth/api")>()),
  getSessionFromCtx: mocks.getSessionFromCtx,
}));

vi.mock("../admin/audit/record-admin-action", () => ({
  recordAdminAction: mocks.recordAdminAction,
}));

vi.mock("../ws", () => ({
  revokeWorkspaceRoleChange: mocks.revokeWorkspaceRoleChange,
}));

vi.mock("../database", async (original) => {
  const actual = await original<typeof import("../database")>();
  const nextResult = () => Promise.resolve(mocks.selectRows.shift() ?? []);
  const chain = () => ({
    from: () => ({
      where: () => {
        const pending = nextResult();
        return Object.assign(pending, { limit: () => pending });
      },
    }),
  });
  return {
    ...actual,
    default: {
      select: () => chain(),
    },
  };
});

import {
  captureApiKeyDeleteBefore,
  recordApiKeyAuditAfter,
} from "./api-key-audit-hooks";
import {
  guardWorkspaceRoleMutationBefore,
  revokeAffectedRoleMembersAfter,
} from "./workspace-role-guards";

describe("Better Auth lifecycle hooks (before/after context sharing)", () => {
  beforeEach(() => {
    mocks.getSessionFromCtx.mockReset();
    mocks.recordAdminAction.mockReset().mockResolvedValue(undefined);
    mocks.revokeWorkspaceRoleChange.mockReset().mockResolvedValue(undefined);
    mocks.selectRows.length = 0;
  });

  it("shares pending role targets across Better Auth's cloned before ctx and suppresses WS revoke on APIError", async () => {
    const sharedContext: { returned?: unknown } = {};
    const baseCtx = {
      path: "/organization/update-role",
      headers: new Headers(),
      body: {
        organizationId: "ws_1",
        roleId: "role_1",
        data: { permission: { task: ["read", "comment"] } },
      },
      context: sharedContext,
    };

    // Better Auth passes `{ ...ctx, returnHeaders: true }` to before hooks and `ctx` to after hooks.
    mocks.selectRows.push([{ id: "role_1", role: "reviewer" }]);
    await guardWorkspaceRoleMutationBefore(
      { ...baseCtx, returnHeaders: true } as never,
      "ws_1",
    );

    // Failed mutation (APIError): must NOT revoke WS connections and must clear WeakMap entry.
    sharedContext.returned = new APIError("FORBIDDEN", { message: "Denied" });
    await revokeAffectedRoleMembersAfter(baseCtx as never);
    expect(mocks.revokeWorkspaceRoleChange).not.toHaveBeenCalled();

    // Successful mutation: revokes all affected members across the cloned before/after ctx pair.
    mocks.selectRows.push(
      [{ id: "role_1", role: "reviewer" }],
      [{ userId: "user_a" }, { userId: "user_b" }],
    );
    await guardWorkspaceRoleMutationBefore(
      { ...baseCtx, returnHeaders: true } as never,
      "ws_1",
    );
    sharedContext.returned = { role: "reviewer" };
    await revokeAffectedRoleMembersAfter(baseCtx as never);
    expect(mocks.revokeWorkspaceRoleChange).toHaveBeenCalledTimes(2);
    expect(mocks.revokeWorkspaceRoleChange).toHaveBeenCalledWith(
      "user_a",
      "ws_1",
    );
    expect(mocks.revokeWorkspaceRoleChange).toHaveBeenCalledWith(
      "user_b",
      "ws_1",
    );
  });

  it("rejects ambiguous roleId + roleName selectors in guardWorkspaceRoleMutationBefore", async () => {
    await expect(
      guardWorkspaceRoleMutationBefore(
        {
          path: "/organization/update-role",
          headers: new Headers(),
          body: {
            organizationId: "ws_1",
            roleId: "role_1",
            roleName: "reviewer",
            data: { roleName: "admin" },
          },
          context: {},
        } as never,
        "ws_1",
      ),
    ).rejects.toMatchObject({
      body: { code: "AMBIGUOUS_ROLE_SELECTOR" },
    });
  });

  it("shares deleted API key metadata across cloned before/after ctx and skips audit on APIError", async () => {
    mocks.getSessionFromCtx.mockResolvedValue({
      user: { id: "user_1", name: "Ada", email: "ada@example.test" },
      session: { activeOrganizationId: "ws_1" },
    });
    const sharedContext: { returned?: unknown } = {};
    const baseCtx = {
      path: "/api-key/delete",
      headers: new Headers(),
      body: { keyId: "key_1" },
      context: sharedContext,
    };

    // Failed delete must not emit a forged audit entry.
    mocks.selectRows.push([{ id: "key_1", name: "CI Token", start: "kan_ab" }]);
    await captureApiKeyDeleteBefore({
      ...baseCtx,
      returnHeaders: true,
    } as never);
    sharedContext.returned = new APIError("FORBIDDEN", { message: "Denied" });
    await recordApiKeyAuditAfter(baseCtx as never);
    expect(mocks.recordAdminAction).not.toHaveBeenCalled();

    // Successful delete records the pre-captured name and prefix without leaking secrets.
    mocks.selectRows.push([{ id: "key_1", name: "CI Token", start: "kan_ab" }]);
    await captureApiKeyDeleteBefore({
      ...baseCtx,
      returnHeaders: true,
    } as never);
    sharedContext.returned = { success: true };
    await recordApiKeyAuditAfter(baseCtx as never);
    expect(mocks.recordAdminAction).toHaveBeenCalledTimes(1);
    expect(mocks.recordAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "api_key.revoked",
        targetType: "api_key",
        targetId: "key_1",
        targetLabel: "CI Token",
        metadata: expect.objectContaining({
          keyId: "key_1",
          start: "kan_ab",
          workspaceId: "ws_1",
        }),
      }),
    );
  });
});
