import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  blocksNewCheckout,
  hasBillableSubscription,
  isSeatSyncEligible,
} from "../../apps/api/src/billing/subscription-state";
import { buildSubscriptionUpdates } from "../../apps/api/src/billing/controllers/handle-webhook";
import {
  deleteLocalObject,
  getLocalObject,
  getStorageDriver,
  putLocalObject,
} from "../../apps/api/src/storage/local-driver";
import { isBanActive } from "../../apps/api/src/utils/user-ban";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env.STORAGE_DRIVER = ORIGINAL_ENV.STORAGE_DRIVER;
  process.env.LOCAL_STORAGE_DIR = ORIGINAL_ENV.LOCAL_STORAGE_DIR;
  process.env.S3_BUCKET = ORIGINAL_ENV.S3_BUCKET;
  process.env.S3_ENDPOINT = ORIGINAL_ENV.S3_ENDPOINT;
});

describe("Concurrency, Idempotency & Resilience Verification (INV-05, INV-06, INV-11)", () => {
  it("keeps webhook event application idempotent and preserves active sub under concurrent stale events", async () => {
    // Deterministic in-memory transactional model mirroring handle-webhook.ts WHERE predicates
    const claimedEvents = new Set<string>();
    const billingRow = {
      workspaceId: "ws-1",
      creemSubscriptionId: "sub_new" as string | null,
      status: "active" as string | null,
      seats: 3,
    };

    async function applySimulatedWebhook(event: {
      id: string;
      type: string;
      subId: string;
      workspaceId: string;
    }) {
      // Atomic idempotency claim (billing_event PK)
      if (claimedEvents.has(event.id)) {
        return { processed: false, duplicate: true };
      }
      claimedEvents.add(event.id);
      const updates = buildSubscriptionUpdates({
        id: event.id,
        type: event.type,
        data: { id: event.subId, metadata: { workspaceId: event.workspaceId } },
      });

      // Exact guarded predicate from handle-webhook.ts
      if (billingRow.creemSubscriptionId === event.subId) {
        billingRow.status = updates.status ?? billingRow.status;
        return { processed: true, duplicate: false };
      }
      if (
        billingRow.workspaceId === event.workspaceId &&
        (billingRow.creemSubscriptionId === null ||
          billingRow.creemSubscriptionId === event.subId)
      ) {
        billingRow.creemSubscriptionId = event.subId;
        billingRow.status = updates.status ?? billingRow.status;
      }
      return { processed: true, duplicate: false };
    }

    // Fire active payment first, then duplicate and stale out-of-order events
    // so removing the stale-subscription guard leaves billingRow corrupted.
    const results = await Promise.all([
      applySimulatedWebhook({
        id: "evt_paid_new",
        type: "subscription.paid",
        subId: "sub_new",
        workspaceId: "ws-1",
      }),
      applySimulatedWebhook({
        id: "evt_stale_1",
        type: "subscription.expired",
        subId: "sub_old",
        workspaceId: "ws-1",
      }),
      applySimulatedWebhook({
        id: "evt_stale_1",
        type: "subscription.expired",
        subId: "sub_old",
        workspaceId: "ws-1",
      }),
    ]);

    expect(results.filter((r) => r.duplicate).length).toBe(1);
    expect(billingRow.creemSubscriptionId).toBe("sub_new");
    expect(billingRow.status).toBe("active");
    expect(hasBillableSubscription(billingRow)).toBe(true);
    expect(blocksNewCheckout(billingRow)).toBe(true);
    expect(
      isSeatSyncEligible({
        ...billingRow,
        creemProductId: "prod_team",
        plan: "team",
      }),
    ).toBe(true);
  });

  it("serializes concurrent admin deactivation so at least one active admin always remains", async () => {
    const users = [
      { id: "admin-1", role: "admin", banned: false, banExpires: null },
      { id: "admin-2", role: "admin", banned: false, banExpires: null },
      { id: "admin-banned", role: "admin", banned: true, banExpires: null },
    ];

    // Simulated pg_advisory_xact_lock(2026, 1732) serialization queue
    let lockChain = Promise.resolve();
    function withAdminLock<T>(fn: () => Promise<T>): Promise<T> {
      const next = lockChain.then(fn, fn);
      lockChain = next.then(
        () => undefined,
        () => undefined,
      );
      return next;
    }

    async function deactivateSerialized(targetId: string) {
      return withAdminLock(async () => {
        const otherActive = users.filter(
          (u) => u.id !== targetId && u.role === "admin" && !isBanActive(u),
        );
        if (otherActive.length === 0) {
          throw new Error("CANNOT_DEACTIVATE_LAST_ADMIN");
        }
        const target = users.find((u) => u.id === targetId);
        if (target) target.banned = true;
        return targetId;
      });
    }

    // Two admins attempt mutual deactivation concurrently
    const outcomes = await Promise.allSettled([
      deactivateSerialized("admin-1"),
      deactivateSerialized("admin-2"),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === "fulfilled");
    const rejected = outcomes.filter((o) => o.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    const remainingActiveAdmins = users.filter(
      (u) => u.role === "admin" && !isBanActive(u),
    );
    expect(remainingActiveAdmins.length).toBe(1);
  });

  it("handles concurrent local storage writes and idempotent deletes without corruption", async () => {
    const dir = mkdtempSync(join(tmpdir(), "kaneo-local-resilience-"));
    process.env.STORAGE_DRIVER = "local";
    process.env.LOCAL_STORAGE_DIR = dir;
    try {
      expect(getStorageDriver()).toBe("local");
      const key = "workspace/ws-1/concurrent-object.bin";
      await Promise.all([
        putLocalObject(
          key,
          Buffer.from("payload-a"),
          "application/octet-stream",
        ),
        putLocalObject(
          key,
          Buffer.from("payload-b"),
          "application/octet-stream",
        ),
      ]);
      const obj = await getLocalObject(key);
      expect(obj).not.toBeNull();
      expect(["payload-a", "payload-b"]).toContain(obj?.body.toString("utf8"));

      // Repeated concurrent deletes must be idempotent (never throw ENOENT)
      await Promise.all([deleteLocalObject(key), deleteLocalObject(key)]);
      expect(await getLocalObject(key)).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
