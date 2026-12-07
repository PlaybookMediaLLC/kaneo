import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import deactivateUser from "../../apps/api/src/admin/controllers/deactivate-user";
import handleWebhook from "../../apps/api/src/billing/controllers/handle-webhook";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import moveProject from "../../apps/api/src/project/controllers/move-project";
import {
  localStorageRoutes,
  signLocalStorageToken,
} from "../../apps/api/src/storage/local-driver";
import bulkUpdateTasks from "../../apps/api/src/task/controllers/bulk-update-tasks";
import { getInvitationDetails } from "../../apps/api/src/utils/check-registration-allowed";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

describe("API integration: golden-path audit regressions", () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  it("[INC-006] ignores stale subscription and checkout webhooks while allowing resubscription after cancel", async () => {
    const owner = await createWorkspaceMember({ role: "owner" });
    await db.insert(schema.workspaceBillingTable).values({
      workspaceId: owner.workspace.id,
      plan: "team",
      status: "active",
      seats: 3,
      creemSubscriptionId: "sub_live",
      creemProductId: "prod_team_monthly",
    });

    // Stale cancel from an old subscription must not clobber active sub_live
    await handleWebhook({
      id: "evt-stale-cancel",
      type: "subscription.canceled",
      data: {
        id: "sub_old",
        status: "canceled",
        metadata: { workspaceId: owner.workspace.id },
      },
    });

    // Stale checkout.completed for another subscription must not clobber active sub_live
    await handleWebhook({
      id: "evt-stale-checkout",
      type: "checkout.completed",
      data: {
        metadata: { workspaceId: owner.workspace.id },
        subscription: { id: "sub_stale_checkout", status: "active" },
      },
    });

    const [afterStale] = await db
      .select()
      .from(schema.workspaceBillingTable)
      .where(eq(schema.workspaceBillingTable.workspaceId, owner.workspace.id));
    expect(afterStale.creemSubscriptionId).toBe("sub_live");
    expect(afterStale.status).toBe("active");

    // Legitimate cancel of sub_live succeeds, then resubscription to sub_renewed activates
    await handleWebhook({
      id: "evt-live-cancel",
      type: "subscription.canceled",
      data: { id: "sub_live", status: "canceled" },
    });
    await handleWebhook({
      id: "evt-resub-active",
      type: "subscription.active",
      data: {
        id: "sub_renewed",
        status: "active",
        metadata: { workspaceId: owner.workspace.id },
      },
    });

    const [afterResub] = await db
      .select()
      .from(schema.workspaceBillingTable)
      .where(eq(schema.workspaceBillingTable.workspaceId, owner.workspace.id));
    expect(afterResub.creemSubscriptionId).toBe("sub_renewed");
    expect(afterResub.status).toBe("active");
  });

  it("[INC-008] blocks deactivating the last active instance admin even when another admin is banned", async () => {
    const soleActive = await createWorkspaceMember({ role: "owner" });
    const bannedAdmin = await createWorkspaceMember({ role: "owner" });
    const actor = await createWorkspaceMember({ role: "owner" });

    await db
      .update(schema.userTable)
      .set({ role: "admin" })
      .where(eq(schema.userTable.id, soleActive.user.id));
    await db
      .update(schema.userTable)
      .set({ role: "admin", banned: true, banReason: "Previously disabled" })
      .where(eq(schema.userTable.id, bannedAdmin.user.id));

    await expect(
      deactivateUser(soleActive.user.id, actor.user.id, {
        actorUserId: actor.user.id,
        ipAddress: null,
        userAgent: null,
      }),
    ).rejects.toMatchObject({
      status: 400,
    });

    const [stillActive] = await db
      .select({ banned: schema.userTable.banned })
      .from(schema.userTable)
      .where(eq(schema.userTable.id, soleActive.user.id));
    expect(stillActive.banned).not.toBe(true);
  });

  it("[INC-001] clears source-workspace task shares when moving a project between workspaces", async () => {
    const source = await createWorkspaceMember({ role: "owner" });
    const target = await createWorkspaceMember({ role: "owner" });
    await db.insert(schema.workspaceUserTable).values({
      workspaceId: target.workspace.id,
      userId: source.user.id,
      role: "owner",
      joinedAt: new Date(),
    });

    const { project } = await createProjectFixture({
      workspaceId: source.workspace.id,
      slug: "MOV",
    });
    const [task] = await db
      .insert(schema.taskTable)
      .values({ projectId: project.id, title: "Shared Task", number: 1 })
      .returning();

    const guest = await createWorkspaceMember({
      workspaceId: source.workspace.id,
      role: "guest",
    });
    await db.insert(schema.taskShareTable).values({
      workspaceId: source.workspace.id,
      projectId: project.id,
      taskId: task.id,
      userId: guest.user.id,
      sharedByUserId: source.user.id,
    });

    await moveProject(
      project.id,
      source.workspace.id,
      target.workspace.id,
      source.user.id,
    );

    const remainingShares = await db
      .select()
      .from(schema.taskShareTable)
      .where(eq(schema.taskShareTable.taskId, task.id));
    expect(remainingShares).toHaveLength(0);
  });

  it("[INC-002] scopes bulk removeLabel by workspaceId so cross-workspace labels cannot be detached", async () => {
    const wsA = await createWorkspaceMember({ role: "owner" });
    const wsB = await createWorkspaceMember({ role: "owner" });
    const { project: projA } = await createProjectFixture({
      workspaceId: wsA.workspace.id,
      slug: "WSA",
    });
    const [taskA] = await db
      .insert(schema.taskTable)
      .values({ projectId: projA.id, title: "Task A", number: 1 })
      .returning();

    const [foreignLabel] = await db
      .insert(schema.labelTable)
      .values({
        name: "Foreign",
        color: "#ff0000",
        workspaceId: wsB.workspace.id,
        taskId: taskA.id,
      })
      .returning();

    await expect(
      bulkUpdateTasks({
        taskIds: [taskA.id],
        operation: "removeLabel",
        value: foreignLabel.id,
        userId: wsA.user.id,
      }),
    ).rejects.toMatchObject({ status: 404 });

    const [stillExists] = await db
      .select()
      .from(schema.labelTable)
      .where(eq(schema.labelTable.id, foreignLabel.id));
    expect(stillExists).toBeDefined();
  });

  it("[INC-004] escapes SQL LIKE wildcards in global search", async () => {
    const member = await createWorkspaceMember({ role: "owner" });
    const { project } = await createProjectFixture({
      workspaceId: member.workspace.id,
      slug: "SRC",
    });
    await db.insert(schema.taskTable).values([
      { projectId: project.id, title: "Plain Task Alpha", number: 1 },
      { projectId: project.id, title: "Discount 100% Sale", number: 2 },
    ]);

    mockAuthenticatedSession(member.user);
    const { app } = createApp();
    const res = await app.request(
      `/api/search?${new URLSearchParams({ q: "%", workspaceId: member.workspace.id, type: "tasks" })}`,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { results: Array<{ title: string }> };
    expect(body.results.map((r) => r.title)).toEqual(["Discount 100% Sale"]);
  });

  it("[INC-009] enforces streaming byte cap on local storage uploads without Content-Length", async () => {
    const token = signLocalStorageToken({
      op: "upload",
      key: "inc-009/oversize.bin",
      contentType: "application/octet-stream",
      maxBytes: 16,
    });
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(10));
        controller.enqueue(new Uint8Array(10));
        controller.close();
      },
    });
    const req = new Request(`http://localhost/upload/${token}`, {
      method: "PUT",
      body: stream,
      duplex: "half",
    } as RequestInit);

    const res = await localStorageRoutes.request(req);
    expect(res.status).toBe(413);
  });

  it("[INC-012] rejects declined (rejected) workspace invitations", async () => {
    const inviter = await createWorkspaceMember({ role: "owner" });
    const [rejectedInvite] = await db
      .insert(schema.invitationTable)
      .values({
        workspaceId: inviter.workspace.id,
        email: "declined@example.com",
        role: "member",
        status: "rejected",
        inviterId: inviter.user.id,
        expiresAt: new Date(Date.now() + 86_400_000),
      })
      .returning();

    const details = await getInvitationDetails(rejectedInvite.id);
    expect(details.valid).toBe(false);
    expect(details.error).toContain("declined");
  });
});
