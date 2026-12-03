import { desc, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { sanitizeAuditMetadata } from "../../admin/audit/sanitize-audit-metadata";
import { listAuditLog } from "../../admin/controllers/list-audit-log";
import { WEBHOOK_CATEGORIES } from "../../admin/webhooks/categories";
import db, { schema } from "../../database";
import {
  mapQuillsEventToAdminAudit,
  projectQuillsEventToAdminAudit,
} from "./admin-audit-projection";
import { QUILLS_ADMIN_AUDIT_RULES } from "./admin-audit-projection-rules";

let pool: Pool;
vi.mock("../../database/index", async () => {
  const kaneo = await import("../../database/schema");
  return {
    getDatabasePool: () => pool,
    schema: kaneo,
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
  };
});

const url = process.env.QUILLS_TEST_DATABASE_URL;

const RUN_TAG = `audit-proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdSourceEventIds: string[] = [];

function nextEventId(suffix: string): string {
  const id = `${RUN_TAG}-${suffix}`;
  createdSourceEventIds.push(id);
  return id;
}

afterEach(async () => {
  if (createdSourceEventIds.length === 0) return;
  const ids = createdSourceEventIds.splice(0, createdSourceEventIds.length);
  await db
    .delete(schema.adminAuditLogTable)
    .where(inArray(schema.adminAuditLogTable.sourceEventId, ids));
});

describe("admin-audit-projection (unit)", () => {
  it("maps every bridged rule to a collision-free 2-segment feedback.<verb> action", () => {
    expect(WEBHOOK_CATEGORIES).toContain("feedback");
    const entries = Object.entries(QUILLS_ADMIN_AUDIT_RULES);
    expect(entries.length).toBeGreaterThanOrEqual(45);
    for (const [sourceType, rule] of entries) {
      expect(
        rule.action,
        `Invalid action for ${sourceType}: ${rule.action}`,
      ).toMatch(/^feedback\.[a-z_]+$/);
    }
  });

  it("ignores noisy or non-admin events and customer self-service deletions", () => {
    const ignored = [
      "user.lead_merged",
      "post.voted",
      "post.unvoted",
      "comment.created",
      "conversation.read",
    ];
    for (const type of ignored) {
      expect(
        mapQuillsEventToAdminAudit("ws_test", {
          eventId: "evt_ignore",
          type,
          entityType: "post",
          entityId: "p_1",
          actorType: "user",
        }),
      ).toBeNull();
    }

    expect(
      mapQuillsEventToAdminAudit("ws_test", {
        eventId: "evt_cust_del",
        type: "post.deleted",
        entityType: "post",
        entityId: "p_1",
        actorType: "customer",
      }),
    ).toBeNull();

    expect(
      mapQuillsEventToAdminAudit("ws_test", {
        eventId: "evt_team_del",
        type: "post.deleted",
        entityType: "post",
        entityId: "p_1",
        actorType: "user",
      })?.action,
    ).toBe("feedback.post_deleted");
  });

  it("enforces strict per-event allowlist, renames apiKeyId -> keyId, and strips secrets/PII", () => {
    const rejected = mapQuillsEventToAdminAudit("ws_1", {
      eventId: "evt_rej",
      type: "post.rejected",
      entityType: "post",
      entityId: "post_1",
      actorType: "user",
      payload: {
        reason: "Contains private customer complaint text",
        email: "customer@example.com",
        body: "Sensitive message body",
        receipt: { area: "posts", before: {}, after: {} },
      },
      context: {
        ipAddress: "198.51.100.42",
        userAgent: "KaneoTest/1.0",
      },
    });
    expect(rejected).toMatchObject({
      action: "feedback.post_rejected",
      targetType: "post",
      targetId: "post_1",
      targetLabel: null,
      workspaceId: "ws_1",
      sourceEventId: "evt_rej",
      metadata: { workspaceId: "ws_1" },
      ipAddress: "198.51.100.42",
      userAgent: "KaneoTest/1.0",
    });

    const spam = mapQuillsEventToAdminAudit("ws_1", {
      eventId: "evt_spam",
      type: "spam_block.created",
      entityType: "spam_block",
      entityId: "sb_1",
      actorType: "user",
      payload: { kind: "ip_cidr", value: "203.0.113.0/24" },
    });
    expect(spam?.metadata).toEqual({ workspaceId: "ws_1", kind: "ip_cidr" });
    expect(spam?.targetLabel).toBeNull();

    const appReg = mapQuillsEventToAdminAudit("ws_1", {
      eventId: "evt_app",
      type: "app.registered",
      entityType: "app",
      entityId: "app_1",
      actorType: "user",
      payload: {
        apiKeyId: "ak_123",
        apiKey: "kn_live_secret_value",
        secret: "super_secret",
        grantedScopes: "posts:read,posts:write",
      },
    });
    expect(appReg?.action).toBe("feedback.api_key_created");
    expect(appReg?.metadata).toEqual({
      workspaceId: "ws_1",
      keyId: "ak_123",
      grantedScopes: "posts:read,posts:write",
    });
    // Ensure sanitizeAuditMetadata preserves keyId while existing reason behavior stays intact.
    expect(sanitizeAuditMetadata(appReg?.metadata)).toEqual({
      workspaceId: "ws_1",
      keyId: "ak_123",
      grantedScopes: "posts:read,posts:write",
    });
    expect(sanitizeAuditMetadata({ reason: "Left", apiKey: "secret" })).toEqual(
      { reason: "Left" },
    );
  });
});

describe.skipIf(!url)("admin-audit-projection (PostgreSQL integration)", () => {
  beforeAll(() => {
    pool = new Pool({ connectionString: url, max: 2 });
  });
  afterAll(async () => {
    await pool?.end();
  });

  it("projects all 7 feedback categories, enforces idempotency on replay, and filters by workspaceId", async () => {
    const wsA = `${RUN_TAG}-ws-a`;
    const wsB = `${RUN_TAG}-ws-b`;
    const occurredAt = new Date("2026-06-01T12:00:00.000Z");

    const sampleEvents = [
      // 1. Moderation
      {
        ws: wsA,
        eventId: nextEventId("mod"),
        type: "post.rejected",
        entityType: "post",
        entityId: "post_100",
        payload: {
          reason: "Private moderation note that must never be stored",
        },
        expectedAction: "feedback.post_rejected",
        expectedMeta: { workspaceId: wsA },
      },
      // 2. Merge
      {
        ws: wsA,
        eventId: nextEventId("merge"),
        type: "post.merged",
        entityType: "post",
        entityId: "post_dup",
        payload: { canonicalPostId: "post_canon", commentText: "never" },
        expectedAction: "feedback.post_merged",
        expectedMeta: { workspaceId: wsA, canonicalPostId: "post_canon" },
      },
      // 3. Board / status / settings
      {
        ws: wsA,
        eventId: nextEventId("board"),
        type: "board.created",
        entityType: "board",
        entityId: "board_1",
        payload: { slug: "feature-requests", receipt: { before: {} } },
        expectedAction: "feedback.board_created",
        expectedMeta: { workspaceId: wsA, slug: "feature-requests" },
      },
      // 4. Import
      {
        ws: wsA,
        eventId: nextEventId("import"),
        type: "import.finished",
        entityType: "import_run",
        entityId: "imp_1",
        payload: { status: "completed", format: "csv", rawRows: "PII" },
        expectedAction: "feedback.import_completed",
        expectedMeta: {
          workspaceId: wsA,
          status: "completed",
          format: "csv",
        },
      },
      // 5. Export
      {
        ws: wsA,
        eventId: nextEventId("export"),
        type: "export.downloaded",
        entityType: "export_run",
        entityId: "exp_1",
        payload: { format: "zip", sizeBytes: "4096", token: "signed-url" },
        expectedAction: "feedback.export_downloaded",
        expectedMeta: {
          workspaceId: wsA,
          format: "zip",
          sizeBytes: "4096",
        },
      },
      // 6. API key / webhook / secret
      {
        ws: wsA,
        eventId: nextEventId("key"),
        type: "app.registered",
        entityType: "app",
        entityId: "app_42",
        payload: {
          apiKeyId: "key_99",
          apiKey: "kn_must_be_stripped",
          grantedScopes: "feedback:read",
        },
        expectedAction: "feedback.api_key_created",
        expectedMeta: {
          workspaceId: wsA,
          keyId: "key_99",
          grantedScopes: "feedback:read",
        },
      },
      // 7. Integration (in workspace B to test workspaceId filtering)
      {
        ws: wsB,
        eventId: nextEventId("int"),
        type: "integration.connected",
        entityType: "integration",
        entityId: "int_slack_1",
        payload: {
          integrationType: "slack",
          channel: "#feedback",
          accessToken: "xoxb-secret",
        },
        expectedAction: "feedback.integration_connected",
        expectedMeta: {
          workspaceId: wsB,
          integrationType: "slack",
          channel: "#feedback",
        },
      },
    ];

    for (const sample of sampleEvents) {
      const projected = await projectQuillsEventToAdminAudit(
        sample.ws,
        {
          eventId: sample.eventId,
          type: sample.type,
          entityType: sample.entityType,
          entityId: sample.entityId,
          actorType: "user",
          payload: sample.payload,
          context: { ipAddress: "198.51.100.7", userAgent: "QuillsWorker/1.0" },
          occurredAt,
        },
        { userId: null, name: "Mod Admin", email: "mod@example.com" },
      );
      expect(projected).toBe(true);
    }

    // Replay the first event: ON CONFLICT DO NOTHING must keep row count identical.
    const replay = await projectQuillsEventToAdminAudit(
      wsA,
      {
        eventId: sampleEvents[0]!.eventId,
        type: sampleEvents[0]!.type,
        entityType: sampleEvents[0]!.entityType,
        entityId: sampleEvents[0]!.entityId,
        actorType: "user",
        payload: sampleEvents[0]!.payload,
        occurredAt,
      },
      { userId: null, name: "Mod Admin", email: "mod@example.com" },
    );
    expect(replay).toBe(true);

    const rowsA = await listAuditLog({
      workspaceId: wsA,
      action: "feedback",
      page: 1,
      limit: 25,
    });
    expect(rowsA.total).toBe(6);
    expect(rowsA.entries.every((entry) => entry.workspaceId === wsA)).toBe(
      true,
    );
    expect(rowsA.entries.every((entry) => entry.targetLabel === null)).toBe(
      true,
    );

    const rowsB = await listAuditLog({
      workspaceId: wsB,
      action: "feedback",
      page: 1,
      limit: 25,
    });
    expect(rowsB.total).toBe(1);
    expect(rowsB.entries[0]).toMatchObject({
      action: "feedback.integration_connected",
      workspaceId: wsB,
      targetType: "integration",
      targetId: "int_slack_1",
      targetLabel: null,
      ipAddress: "198.51.100.7",
      userAgent: "QuillsWorker/1.0",
      metadata: {
        workspaceId: wsB,
        integrationType: "slack",
        channel: "#feedback",
      },
    });

    const byAction = new Map(
      [...rowsA.entries, ...rowsB.entries].map((entry) => [
        entry.action,
        entry,
      ]),
    );
    for (const sample of sampleEvents) {
      const stored = byAction.get(sample.expectedAction);
      expect(
        stored,
        `Missing projected row for ${sample.expectedAction}`,
      ).toBeDefined();
      expect(stored?.metadata).toEqual(sample.expectedMeta);
    }

    // Direct DB check that only one row exists for the replayed sourceEventId.
    const persisted = await db
      .select({ id: schema.adminAuditLogTable.id })
      .from(schema.adminAuditLogTable)
      .where(
        eq(schema.adminAuditLogTable.sourceEventId, sampleEvents[0]!.eventId),
      )
      .orderBy(desc(schema.adminAuditLogTable.createdAt))
      .limit(5);
    expect(persisted).toHaveLength(1);
  });
});
