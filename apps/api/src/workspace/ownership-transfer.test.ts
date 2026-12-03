import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import removeWorkspaceMember from "../admin/controllers/remove-workspace-member";
import transferWorkspaceOwnership from "../admin/controllers/transfer-workspace-ownership";
import updateWorkspaceMemberRole from "../admin/controllers/update-workspace-member-role";
import apiDb from "../database";
import { withQuillsWorkspace } from "../database/quills/client";
import { apps as quillsApps } from "../database/quills/schema/apps";
import * as kaneo from "../database/schema";
import { ApiError } from "../errors/api-error";
import deleteAccountData from "../user/controllers/delete-account-data";
import { reconcileOidcGroupRoles } from "../utils/oidc-group-sync";
import * as wsModule from "../ws";
import workspaceRoutes from "./index";
import {
  cancelPendingOwnershipTransfersForUser,
  isOwnerRole,
} from "./ownership-transfer-helpers";

let pool: Pool;
vi.mock("../database/index", () => ({
  getDatabasePool: () => pool,
  get schema() {
    return kaneo;
  },
  default: new Proxy(
    {},
    {
      get(_target, property) {
        const db = drizzle(pool, { schema: kaneo });
        const value = Reflect.get(db, property);
        return typeof value === "function" ? value.bind(db) : value;
      },
    },
  ),
}));

const url = process.env.QUILLS_TEST_DATABASE_URL;

type TestActor = {
  userId: string;
  viaApiKey?: string;
};

function createTestApp(actorRef: { current: TestActor }) {
  const app = new Hono();
  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return c.json({ message: err.message, code: err.code }, err.status);
    }
    if (err instanceof HTTPException) {
      return c.json({ message: err.message }, err.status);
    }
    return c.json({ message: err.message }, 500);
  });
  app.use("*", async (c, next) => {
    const actor = actorRef.current;
    c.set("userId" as never, actor.userId as never);
    if (actor.viaApiKey) {
      c.set("apiKey" as never, { id: actor.viaApiKey } as never);
    } else {
      c.set("session" as never, { id: `sess-${actor.userId}` } as never);
      c.set("user" as never, { id: actor.userId } as never);
    }
    return next();
  });
  app.route("/workspace", workspaceRoutes);
  return app;
}

describe("isOwnerRole (unit)", () => {
  it("matches canonical and comma-separated owner roles safely", () => {
    expect(isOwnerRole("owner")).toBe(true);
    expect(isOwnerRole("owner,admin")).toBe(true);
    expect(isOwnerRole("admin,owner")).toBe(true);
    expect(isOwnerRole("admin")).toBe(false);
    expect(isOwnerRole("owner_custom")).toBe(false);
    expect(isOwnerRole(" owner ")).toBe(false);
    expect(isOwnerRole(null)).toBe(false);
    expect(isOwnerRole(undefined)).toBe(false);
  });
});

describe.skipIf(!url)(
  "Workspace ownership transfer (#121, real PostgreSQL)",
  () => {
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const wsId = `ws_ot_${suffix}`;
    const archivedWsId = `ws_ot_arch_${suffix}`;
    const ownerId = `u_ot_owner_${suffix}`;
    const nomineeId = `u_ot_nom_${suffix}`;
    const bystanderId = `u_ot_byst_${suffix}`;
    const outsiderId = `u_ot_out_${suffix}`;
    const bannedId = `u_ot_ban_${suffix}`;
    const anonId = `u_ot_anon_${suffix}`;
    const adminActorId = `u_ot_inst_${suffix}`;
    const projectId = `proj_ot_${suffix}`;

    const actorRef = { current: { userId: ownerId } as TestActor };
    const app = createTestApp(actorRef);
    const createdWorkspaceIds = [wsId, archivedWsId];
    const createdUserIds = [
      ownerId,
      nomineeId,
      bystanderId,
      outsiderId,
      bannedId,
      anonId,
      adminActorId,
    ];

    const db = () => drizzle(pool, { schema: kaneo });

    function readTransfer(json: Record<string, unknown> | null) {
      return (json?.transfer ?? {}) as { id: string; status: string };
    }

    async function req(
      actor: TestActor,
      method: string,
      path: string,
      body?: Record<string, unknown>,
    ) {
      actorRef.current = actor;
      const res = await app.request(path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = (await res.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      return { status: res.status, json };
    }

    beforeAll(async () => {
      pool = new Pool({ connectionString: url });
      const now = new Date();
      await db()
        .insert(kaneo.userTable)
        .values([
          {
            id: ownerId,
            name: "Agency Owner",
            email: `owner_${suffix}@example.com`,
          },
          {
            id: nomineeId,
            name: "Client Admin",
            email: `nominee_${suffix}@example.com`,
          },
          {
            id: bystanderId,
            name: "Team Member",
            email: `bystander_${suffix}@example.com`,
          },
          {
            id: outsiderId,
            name: "Outsider",
            email: `outsider_${suffix}@example.com`,
          },
          {
            id: bannedId,
            name: "Banned User",
            email: `banned_${suffix}@example.com`,
            banned: true,
          },
          {
            id: anonId,
            name: "Anon User",
            email: `anon_${suffix}@example.com`,
            isAnonymous: true,
          },
          {
            id: adminActorId,
            name: "Instance Admin",
            email: `instadmin_${suffix}@example.com`,
            role: "admin",
          },
        ]);

      await db()
        .insert(kaneo.workspaceTable)
        .values([
          { id: wsId, name: "Agency Client WS", slug: wsId, createdAt: now },
          {
            id: archivedWsId,
            name: "Archived WS",
            slug: archivedWsId,
            createdAt: now,
            archivedAt: now,
          },
        ]);

      await db()
        .insert(kaneo.workspaceUserTable)
        .values([
          { workspaceId: wsId, userId: ownerId, role: "owner", joinedAt: now },
          {
            workspaceId: wsId,
            userId: nomineeId,
            role: "member",
            joinedAt: now,
          },
          {
            workspaceId: wsId,
            userId: bystanderId,
            role: "admin",
            joinedAt: now,
          },
          {
            workspaceId: wsId,
            userId: bannedId,
            role: "member",
            joinedAt: now,
          },
          { workspaceId: wsId, userId: anonId, role: "member", joinedAt: now },
          {
            workspaceId: archivedWsId,
            userId: ownerId,
            role: "owner",
            joinedAt: now,
          },
          {
            workspaceId: archivedWsId,
            userId: nomineeId,
            role: "member",
            joinedAt: now,
          },
        ]);

      await db()
        .insert(kaneo.projectTable)
        .values({
          id: projectId,
          workspaceId: wsId,
          slug: `p-${suffix}`,
          name: "Restricted Project",
        });
    });

    afterAll(async () => {
      for (const id of createdWorkspaceIds) {
        await db()
          .delete(kaneo.workspaceTable)
          .where(eq(kaneo.workspaceTable.id, id));
      }
      for (const id of createdUserIds) {
        await db().delete(kaneo.userTable).where(eq(kaneo.userTable.id, id));
      }
      await pool.end();
    });

    it("blocks API keys, non-members, non-member instance admins, and archived workspaces", async () => {
      const apiKeyId = `key_guard_${suffix}`;
      await db()
        .insert(kaneo.apikeyTable)
        .values({
          id: apiKeyId,
          referenceId: ownerId,
          name: "Owner CI Key",
          start: "kn_live_",
          key: `hash_${apiKeyId}`,
          enabled: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

      const viaKey = await req(
        { userId: ownerId, viaApiKey: apiKeyId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(viaKey.status).toBe(403);
      expect(viaKey.json?.code).toBe("SESSION_REQUIRED");

      const outsider = await req(
        { userId: outsiderId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(outsider.status).toBe(404);

      const nonMemberAdmin = await req(
        { userId: adminActorId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(nonMemberAdmin.status).toBe(403);

      const archived = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${archivedWsId}/ownership-transfer`,
        { toUserId: nomineeId },
      );
      expect(archived.status).toBe(403);
      expect(archived.json?.code).toBe("WORKSPACE_ARCHIVED");

      await db()
        .delete(kaneo.apikeyTable)
        .where(eq(kaneo.apikeyTable.id, apiKeyId));
    });

    it("rejects invalid initiate targets (non-owner, self, non-member, banned, anonymous)", async () => {
      const nonOwner = await req(
        { userId: bystanderId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: nomineeId },
      );
      expect(nonOwner.status).toBe(403);

      const self = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: ownerId },
      );
      expect(self.status).toBe(400);

      const nonMember = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: outsiderId },
      );
      expect(nonMember.status).toBe(404);

      const banned = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: bannedId },
      );
      expect(banned.status).toBe(400);
      expect(banned.json?.code).toBe("TARGET_USER_BANNED");

      const anon = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: anonId },
      );
      expect(anon.status).toBe(400);
      expect(anon.json?.code).toBe("TARGET_USER_ANONYMOUS");
    });

    it("initiates transfer, scopes GET visibility + sanitized reference_id keys, and supports decline & cancel", async () => {
      const now = new Date();
      const activeKeyId = `key_act_${suffix}`;
      const expiredKeyId = `key_exp_${suffix}`;
      await db()
        .insert(kaneo.apikeyTable)
        .values([
          {
            id: activeKeyId,
            referenceId: ownerId,
            userId: null,
            name: "Agency CLI",
            start: "kn_cli_",
            key: `secret_hash_${activeKeyId}`,
            enabled: true,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: expiredKeyId,
            referenceId: ownerId,
            userId: null,
            name: "Expired Key",
            start: "kn_old_",
            key: `secret_hash_${expiredKeyId}`,
            enabled: true,
            expiresAt: new Date(now.getTime() - 60_000),
            createdAt: now,
            updatedAt: now,
          },
        ]);

      const init = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: nomineeId, revokeOldOwnerTokens: false },
      );
      expect(init.status).toBe(201);
      expect(init.json?.emailSent).toBe(false);
      expect(String(init.json?.confirmUrl)).toContain(`workspaceId=${wsId}`);
      const transferId = readTransfer(init.json).id;

      // Duplicate initiate returns 409.
      const dup = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: bystanderId },
      );
      expect(dup.status).toBe(409);

      // Notification persisted for nominee.
      const notifs = await db()
        .select()
        .from(kaneo.notificationTable)
        .where(
          and(
            eq(kaneo.notificationTable.userId, nomineeId),
            eq(kaneo.notificationTable.resourceId, wsId),
          ),
        );
      expect(notifs.length).toBeGreaterThanOrEqual(1);

      // Owner sees transfer + active API keys (no key hash, excludes expired).
      const ownerGet = await req(
        { userId: ownerId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(ownerGet.status).toBe(200);
      expect(readTransfer(ownerGet.json).id).toBe(transferId);
      const keys = ownerGet.json?.activeApiKeys as Array<
        Record<string, unknown>
      >;
      expect(keys.map((k) => k.id)).toEqual([activeKeyId]);
      expect(keys[0]?.key).toBeUndefined();

      // Nominee sees transfer, NEVER activeApiKeys.
      const nomineeGet = await req(
        { userId: nomineeId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(nomineeGet.status).toBe(200);
      expect(readTransfer(nomineeGet.json).id).toBe(transferId);
      expect(nomineeGet.json?.activeApiKeys).toBeUndefined();

      // Unrelated member sees { transfer: null }.
      const bystanderGet = await req(
        { userId: bystanderId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(bystanderGet.status).toBe(200);
      expect(bystanderGet.json?.transfer).toBeNull();
      expect(bystanderGet.json?.activeApiKeys).toBeUndefined();

      // Owner cannot decline; nominee cannot cancel.
      const ownerDecline = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer/${transferId}/decline`,
      );
      expect(ownerDecline.status).toBe(403);
      const nomineeCancel = await req(
        { userId: nomineeId },
        "DELETE",
        `/workspace/${wsId}/ownership-transfer/${transferId}`,
      );
      expect(nomineeCancel.status).toBe(403);

      // Nominee declines cleanly.
      const declined = await req(
        { userId: nomineeId },
        "POST",
        `/workspace/${wsId}/ownership-transfer/${transferId}/decline`,
      );
      expect(declined.status).toBe(200);
      expect(readTransfer(declined.json).status).toBe("declined");

      await db()
        .delete(kaneo.apikeyTable)
        .where(eq(kaneo.apikeyTable.referenceId, ownerId));
    });

    it("confirms atomically: swaps roles, clears project access, revokes workspace quills.apps + optional personal keys, logs audit, and fires post-commit WS revocations", async () => {
      const now = new Date();
      const personalKeyId = `key_pers_${suffix}`;
      const ownerAppKeyId = `key_app_own_${suffix}`;
      const otherAppKeyId = `key_app_oth_${suffix}`;

      await db()
        .insert(kaneo.apikeyTable)
        .values([
          {
            id: personalKeyId,
            referenceId: ownerId,
            userId: null,
            name: "Personal Key",
            start: "kn_p_",
            key: `hash_${personalKeyId}`,
            enabled: true,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: ownerAppKeyId,
            referenceId: ownerId,
            userId: null,
            name: "Owner App Key",
            start: "kn_a1_",
            key: `hash_${ownerAppKeyId}`,
            enabled: true,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: otherAppKeyId,
            referenceId: bystanderId,
            userId: null,
            name: "Bystander App Key",
            start: "kn_a2_",
            key: `hash_${otherAppKeyId}`,
            enabled: true,
            createdAt: now,
            updatedAt: now,
          },
        ]);

      await withQuillsWorkspace(
        { workspaceId: wsId, userId: ownerId },
        async (qdb) => {
          await qdb.insert(quillsApps).values([
            {
              workspaceId: wsId,
              id: `app_own_${suffix}`,
              name: "Owner App",
              apiKeyId: ownerAppKeyId,
              status: "active",
            },
            {
              workspaceId: wsId,
              id: `app_oth_${suffix}`,
              name: "Bystander App",
              apiKeyId: otherAppKeyId,
              status: "active",
            },
          ]);
        },
      );

      await db().insert(kaneo.workspaceMemberAccessTable).values({
        workspaceId: wsId,
        userId: nomineeId,
        projectAccess: "selected",
      });
      await db().insert(kaneo.workspaceMemberProjectTable).values({
        workspaceId: wsId,
        userId: nomineeId,
        projectId,
      });

      const roleSpy = vi.spyOn(wsModule, "revokeWorkspaceRoleChange");
      const keySpy = vi.spyOn(wsModule, "revokeApiKeyConnections");

      const init = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: nomineeId, revokeOldOwnerTokens: false },
      );
      expect(init.status).toBe(201);
      const transferId = readTransfer(init.json).id;

      // Owner cannot confirm their own transfer.
      const wrongConfirm = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer/${transferId}/confirm`,
      );
      expect(wrongConfirm.status).toBe(403);

      // Nominee confirms!
      const confirmed = await req(
        { userId: nomineeId },
        "POST",
        `/workspace/${wsId}/ownership-transfer/${transferId}/confirm`,
      );
      expect(confirmed.status).toBe(200);
      expect(confirmed.json?.revokedKeyCount).toBe(1);

      const members = await db()
        .select({
          userId: kaneo.workspaceUserTable.userId,
          role: kaneo.workspaceUserTable.role,
        })
        .from(kaneo.workspaceUserTable)
        .where(eq(kaneo.workspaceUserTable.workspaceId, wsId));
      const roles = new Map(members.map((m) => [m.userId, m.role]));
      expect(roles.get(nomineeId)).toBe("owner");
      expect(roles.get(ownerId)).toBe("admin");

      // Project access restriction cleared for new owner.
      const accessRows = await db()
        .select()
        .from(kaneo.workspaceMemberAccessTable)
        .where(
          and(
            eq(kaneo.workspaceMemberAccessTable.workspaceId, wsId),
            eq(kaneo.workspaceMemberAccessTable.userId, nomineeId),
          ),
        );
      expect(accessRows).toEqual([]);

      // Owner's workspace app key deleted; personal key preserved; bystander's app key untouched.
      const remainingKeys = await db()
        .select({ id: kaneo.apikeyTable.id })
        .from(kaneo.apikeyTable)
        .where(eq(kaneo.apikeyTable.referenceId, ownerId));
      expect(remainingKeys.map((k) => k.id)).toEqual([personalKeyId]);

      const appRows = await withQuillsWorkspace(
        { workspaceId: wsId, userId: nomineeId },
        (qdb) =>
          qdb
            .select({ id: quillsApps.id, status: quillsApps.status })
            .from(quillsApps)
            .where(eq(quillsApps.workspaceId, wsId)),
        { readOnly: true },
      );
      const appStatus = new Map(appRows.map((a) => [a.id, a.status]));
      expect(appStatus.get(`app_own_${suffix}`)).toBe("disabled");
      expect(appStatus.get(`app_oth_${suffix}`)).toBe("active");

      // Audit log written with previousOwner, newOwner, member, and revokedKeyCount.
      const [auditRow] = await db()
        .select()
        .from(kaneo.adminAuditLogTable)
        .where(
          and(
            eq(kaneo.adminAuditLogTable.action, "workspace.owner_transferred"),
            eq(kaneo.adminAuditLogTable.targetId, wsId),
          ),
        )
        .orderBy(desc(kaneo.adminAuditLogTable.createdAt))
        .limit(1);
      expect(auditRow).toBeTruthy();
      expect(auditRow?.metadata).toMatchObject({
        transferId,
        revokedKeyCount: 1,
        workspaceId: wsId,
        previousRole: "member",
        previousOwner: { id: ownerId, name: "Agency Owner" },
        newOwner: { id: nomineeId, name: "Client Admin" },
        member: { id: nomineeId, name: "Client Admin" },
      });
      expect(roleSpy).toHaveBeenCalledWith(ownerId, wsId);
      expect(roleSpy).toHaveBeenCalledWith(nomineeId, wsId);
      expect(keySpy).toHaveBeenCalledWith(ownerId, [ownerAppKeyId]);

      // Transfer back WITH revokeOldOwnerTokens = true to verify full personal key revocation.
      const nomineeKeyId = `key_nom_all_${suffix}`;
      await db()
        .insert(kaneo.apikeyTable)
        .values({
          id: nomineeKeyId,
          referenceId: nomineeId,
          userId: null,
          name: "Nominee Personal",
          start: "kn_np_",
          key: `hash_${nomineeKeyId}`,
          enabled: true,
          createdAt: now,
          updatedAt: now,
        });

      const initBack = await req(
        { userId: nomineeId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: ownerId, revokeOldOwnerTokens: true },
      );
      expect(initBack.status).toBe(201);
      const backId = readTransfer(initBack.json).id;
      const confirmBack = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer/${backId}/confirm`,
      );
      expect(confirmBack.status).toBe(200);
      expect(confirmBack.json?.revokedKeyCount).toBe(1);
      const nomineeRemaining = await db()
        .select({ id: kaneo.apikeyTable.id })
        .from(kaneo.apikeyTable)
        .where(eq(kaneo.apikeyTable.referenceId, nomineeId));
      expect(nomineeRemaining).toEqual([]);

      await db()
        .delete(kaneo.apikeyTable)
        .where(eq(kaneo.apikeyTable.referenceId, ownerId));
      await db()
        .delete(kaneo.apikeyTable)
        .where(eq(kaneo.apikeyTable.referenceId, bystanderId));
    });

    it("expires stale pending transfers, blocks OIDC owner mappings, enforces rate limit, and cancels on membership/role/admin/account changes", async () => {
      // OIDC mapping rejects owner and comma-separated roles.
      const oidcOwner = await req(
        { userId: ownerId },
        "PUT",
        `/workspace/${wsId}/oidc-group-mappings`,
        { groupName: "founders", role: "owner", priority: 10 },
      );
      expect(oidcOwner.status).toBe(400);

      const oidcComma = await req(
        { userId: ownerId },
        "PUT",
        `/workspace/${wsId}/oidc-group-mappings`,
        { groupName: "multi", role: "admin,member", priority: 10 },
      );
      expect(oidcComma.status).toBe(400);

      // Stale expired pending row does not block a fresh initiate.
      const staleId = `tr_stale_${suffix}`;
      await db()
        .insert(kaneo.workspaceOwnershipTransferTable)
        .values({
          id: staleId,
          workspaceId: wsId,
          fromUserId: ownerId,
          toUserId: nomineeId,
          status: "pending",
          expiresAt: new Date(Date.now() - 60_000),
          resolvedAt: null,
        });
      // Reset older rows' createdAt so rate-limit window starts clean for this test.
      await db()
        .update(kaneo.workspaceOwnershipTransferTable)
        .set({ createdAt: new Date(Date.now() - 60 * 60 * 1000) })
        .where(eq(kaneo.workspaceOwnershipTransferTable.workspaceId, wsId));

      const fresh = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: nomineeId },
      );
      expect(fresh.status).toBe(201);
      const [staleRow] = await db()
        .select({ status: kaneo.workspaceOwnershipTransferTable.status })
        .from(kaneo.workspaceOwnershipTransferTable)
        .where(eq(kaneo.workspaceOwnershipTransferTable.id, staleId));
      expect(staleRow?.status).toBe("expired");

      // Role update cancels pending transfer.
      const audit = {
        actorUserId: adminActorId,
        ipAddress: "127.0.0.1",
        userAgent: "test",
      };
      await updateWorkspaceMemberRole(
        { workspaceId: wsId, userId: nomineeId, role: "viewer" },
        audit,
      );
      const afterRoleUpdate = await req(
        { userId: ownerId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(afterRoleUpdate.json?.transfer).toBeNull();

      // OIDC reconcile cancels pending transfer when user's role changes.
      await db().insert(kaneo.oidcGroupRoleMappingTable).values({
        workspaceId: wsId,
        groupName: "editors",
        role: "member",
        priority: 5,
      });
      const initForOidc = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: nomineeId },
      );
      expect(initForOidc.status).toBe(201);
      await reconcileOidcGroupRoles(nomineeId, ["editors"]);
      const afterOidc = await req(
        { userId: ownerId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(afterOidc.json?.transfer).toBeNull();

      // Admin member removal cancels pending transfer.
      const initForRemove = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: bystanderId },
      );
      expect(initForRemove.status).toBe(201);
      await removeWorkspaceMember(
        { workspaceId: wsId, userId: bystanderId },
        audit,
      );
      const afterRemove = await req(
        { userId: ownerId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(afterRemove.json?.transfer).toBeNull();

      // Admin transfer cancels pending transfer & records previousOwner metadata.
      const initForAdmin = await req(
        { userId: ownerId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: nomineeId },
      );
      expect(initForAdmin.status).toBe(201);
      await transferWorkspaceOwnership(
        { workspaceId: wsId, userId: nomineeId },
        audit,
      );
      const afterAdminTransfer = await req(
        { userId: nomineeId },
        "GET",
        `/workspace/${wsId}/ownership-transfer`,
      );
      expect(afterAdminTransfer.json?.transfer).toBeNull();

      // Account deletion cancels pending transfers across workspaces.
      const initForDelete = await req(
        { userId: nomineeId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: ownerId },
      );
      expect(initForDelete.status).toBe(201);
      const canceledViaHelper = await cancelPendingOwnershipTransfersForUser(
        apiDb,
        null,
        ownerId,
      );
      expect(canceledViaHelper).toBe(1);

      // Rate-limit: 5 creates in window -> 6th hits 429.
      const rateLimited = await req(
        { userId: nomineeId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: ownerId },
      );
      expect(rateLimited.status).toBe(429);
      expect(rateLimited.json?.code).toBe("TRANSFER_RATE_LIMITED");

      // Also verify deleteAccountData cancels pending transfers on leave.
      await db()
        .delete(kaneo.workspaceUserTable)
        .where(
          and(
            eq(kaneo.workspaceUserTable.workspaceId, archivedWsId),
            eq(kaneo.workspaceUserTable.userId, nomineeId),
          ),
        );
      await db()
        .update(kaneo.workspaceOwnershipTransferTable)
        .set({ createdAt: new Date(Date.now() - 60 * 60 * 1000) })
        .where(eq(kaneo.workspaceOwnershipTransferTable.workspaceId, wsId));
      // Nominating a limited_collaborator fails with 400 INVALID_TRANSFER_TARGET.
      const limitedId = `user_lim_${suffix}`;
      await db()
        .insert(kaneo.userTable)
        .values({
          id: limitedId,
          name: "Limited Collab",
          email: `limited-${suffix}@example.test`,
          emailVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      await db()
        .insert(kaneo.workspaceUserTable)
        .values({
          id: `mem_lim_${suffix}`,
          workspaceId: wsId,
          userId: limitedId,
          role: "limited_collaborator",
          joinedAt: new Date(),
        });
      const initLimited = await req(
        { userId: nomineeId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: limitedId },
      );
      expect(initLimited.status).toBe(400);
      expect(initLimited.json?.code).toBe("INVALID_TRANSFER_TARGET");

      const initBeforeDelete = await req(
        { userId: nomineeId },
        "POST",
        `/workspace/${wsId}/ownership-transfer`,
        { toUserId: ownerId },
      );
      expect(initBeforeDelete.status).toBe(201);
      const delId = readTransfer(initBeforeDelete.json).id;
      await deleteAccountData(ownerId, apiDb);
      const [afterDeleteRow] = await db()
        .select({ status: kaneo.workspaceOwnershipTransferTable.status })
        .from(kaneo.workspaceOwnershipTransferTable)
        .where(eq(kaneo.workspaceOwnershipTransferTable.id, delId));
      expect(afterDeleteRow?.status).toBe("canceled");
    });
  },
);
