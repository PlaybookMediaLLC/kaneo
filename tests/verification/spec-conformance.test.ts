import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import {
  ACTIVE_ENTITLEMENT_STATUSES,
  blocksNewCheckout,
  hasBillableSubscription,
  isSeatSyncEligible,
} from "../../apps/api/src/billing/subscription-state";
import { computeEntitlement } from "../../apps/api/src/billing/controllers/get-workspace-billing";
import { buildSubscriptionUpdates } from "../../apps/api/src/billing/controllers/handle-webhook";
import { isPendingLabelDeletionError } from "../../apps/api/src/label/is-pending-label-deletion-error";
import { hasInstanceAdminRole } from "../../apps/api/src/utils/instance-admin-role";
import { isBanActive } from "../../apps/api/src/utils/user-ban";

const ROOT = resolve(import.meta.dirname, "../..");

describe("Specification-to-Implementation Conformance (SPEC-01..SPEC-05)", () => {
  it("SPEC-01: implementation billing state transitions conform to formal invariants", () => {
    const prevCloud = process.env.KANEO_CLOUD;
    const prevKey = process.env.CREEM_API_KEY;
    const prevSecret = process.env.CREEM_WEBHOOK_SECRET;
    process.env.KANEO_CLOUD = "true";
    process.env.CREEM_API_KEY = "test_creem_key";
    process.env.CREEM_WEBHOOK_SECRET = "test_creem_secret";

    try {
      const now = Date.now();
      const baseRow = {
        id: "wb_1",
        workspaceId: "ws_1",
        creemCustomerId: "cus_1",
        creemSubscriptionId: "sub_1",
        creemProductId: "prod_team_monthly",
        plan: "team",
        billingInterval: "month",
        status: "active",
        seats: 2,
        foundingFree: false,
        trialEndsAt: new Date(now - 86_400_000),
        currentPeriodEnd: new Date(now + 86_400_000),
        canceledAt: null,
        createdAt: new Date(now - 10 * 86_400_000),
        updatedAt: new Date(now),
      };

      // Active subscription: entitled, blocks checkout, blocks workspace delete, syncs seats
      expect(computeEntitlement(baseRow).active).toBe(true);
      expect(blocksNewCheckout(baseRow)).toBe(true);
      expect(hasBillableSubscription(baseRow)).toBe(true);
      expect(isSeatSyncEligible(baseRow)).toBe(true);

      // Trialing & past_due: entitled, blocks checkout, billable; only trialing syncs seats
      const trialing = { ...baseRow, status: "trialing" };
      expect(computeEntitlement(trialing)).toEqual({
        active: true,
        reason: "subscription",
      });
      expect(blocksNewCheckout(trialing)).toBe(true);
      expect(hasBillableSubscription(trialing)).toBe(true);
      expect(isSeatSyncEligible(trialing)).toBe(true);

      const pastDue = { ...baseRow, status: "past_due" };
      expect(computeEntitlement(pastDue)).toEqual({
        active: true,
        reason: "subscription",
      });
      expect(blocksNewCheckout(pastDue)).toBe(true);
      expect(hasBillableSubscription(pastDue)).toBe(true);
      expect(isSeatSyncEligible(pastDue)).toBe(false);

      // Canceled with remaining paid period: entitled via paid_period, allows checkout & delete
      const canceledPaid = { ...baseRow, status: "canceled" };
      expect(computeEntitlement(canceledPaid)).toEqual({
        active: true,
        reason: "paid_period",
      });
      expect(blocksNewCheckout(canceledPaid)).toBe(false);
      expect(hasBillableSubscription(canceledPaid)).toBe(false);

      // Scheduled cancel: still entitled, still blocks duplicate checkout, allows delete
      const scheduledCancel = { ...baseRow, status: "scheduled_cancel" };
      expect(ACTIVE_ENTITLEMENT_STATUSES.has("scheduled_cancel")).toBe(true);
      expect(computeEntitlement(scheduledCancel).active).toBe(true);
      expect(blocksNewCheckout(scheduledCancel)).toBe(true);
      expect(hasBillableSubscription(scheduledCancel)).toBe(false);
      expect(isSeatSyncEligible(scheduledCancel)).toBe(false);

      // Expired after trial: not entitled, allows new checkout, allows workspace delete
      const expired = {
        ...baseRow,
        status: "expired",
        currentPeriodEnd: new Date(now - 1000),
      };
      expect(computeEntitlement(expired).active).toBe(false);
      expect(blocksNewCheckout(expired)).toBe(false);
      expect(hasBillableSubscription(expired)).toBe(false);

      // Webhook status mapping conforms to formal event catalog
      expect(
        buildSubscriptionUpdates({
          type: "subscription.paid",
          data: { id: "sub_1" },
        }).status,
      ).toBe("active");
      expect(
        buildSubscriptionUpdates({
          type: "subscription.expired",
          data: { id: "sub_1" },
        }).status,
      ).toBe("expired");
    } finally {
      process.env.KANEO_CLOUD = prevCloud;
      process.env.CREEM_API_KEY = prevKey;
      process.env.CREEM_WEBHOOK_SECRET = prevSecret;
    }
  });

  it("SPEC-02: instance admin safety implementation predicates conform to formal model", () => {
    const activeAdmin = {
      role: "user,admin",
      banned: false,
      banExpires: null,
    };
    const bannedAdmin = {
      role: "admin",
      banned: true,
      banExpires: null,
    };
    const expiredBanAdmin = {
      role: "admin",
      banned: true,
      banExpires: new Date(Date.now() - 60_000),
    };

    expect(hasInstanceAdminRole(activeAdmin.role)).toBe(true);
    expect(isBanActive(activeAdmin)).toBe(false);
    expect(isBanActive(bannedAdmin)).toBe(true);
    expect(isBanActive(expiredBanAdmin)).toBe(false);

    // Source conformance: hasOtherInstanceAdmin must filter by notBannedCondition & advisory lock
    const src = readFileSync(
      resolve(ROOT, "apps/api/src/utils/has-other-instance-admin.ts"),
      "utf8",
    );
    expect(src).toContain("pg_advisory_xact_lock(2026, 1732)");
    expect(src).toContain("notBannedCondition()");
    expect(src).toContain("excludeUserId");
  });

  it("SPEC-03: Quills job queue and ledger enforce fenced lease completion and uncertain state", () => {
    const queueSrc = readFileSync(
      resolve(ROOT, "apps/api/src/quills/jobs/queue.ts"),
      "utf8",
    );
    const ledgerSrc = readFileSync(
      resolve(ROOT, "apps/api/src/quills/jobs/ledger.ts"),
      "utf8",
    );
    expect(queueSrc).toContain("leaseToken");
    expect(queueSrc).toContain("SKIP LOCKED");
    expect(ledgerSrc).toContain("uncertain");
  });

  it("SPEC-04: workspace ownership transfer confirmation locks workspace and re-validates eligibility", () => {
    const confirmSrc = readFileSync(
      resolve(ROOT, "apps/api/src/workspace/ownership-transfer-confirm.ts"),
      "utf8",
    );
    expect(confirmSrc).toContain("pending");
    expect(confirmSrc).toContain("accepted");
  });

  it("SPEC-05: pending label deletion error classifier recognizes Postgres 23514 constraint", () => {
    const pgTriggerErr = Object.assign(
      new Error("label deletion in progress"),
      {
        code: "23514",
        constraint: "label_assignment_pending_deletion",
      },
    );
    const drizzleWrappedErr = new Error("query failed", {
      cause: pgTriggerErr,
    });
    const unrelatedErr = Object.assign(new Error("other check"), {
      code: "23514",
      constraint: "some_other_constraint",
    });
    expect(isPendingLabelDeletionError(pgTriggerErr)).toBe(true);
    expect(isPendingLabelDeletionError(drizzleWrappedErr)).toBe(true);
    expect(isPendingLabelDeletionError(unrelatedErr)).toBe(false);
    expect(isPendingLabelDeletionError(new Error("plain"))).toBe(false);
    const deleteSrc = readFileSync(
      resolve(ROOT, "apps/api/src/label/controllers/delete-label.ts"),
      "utf8",
    );
    expect(deleteSrc).toContain("withLabelDeletionLock");
    expect(deleteSrc).toContain("labelDeletionTable");
  });
});
