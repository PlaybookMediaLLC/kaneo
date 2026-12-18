import { describe, expect, it } from "vite-plus/test";
import {
  billableSeatUnitsForPlan,
  hasBillableSubscription,
  isSeatSyncEligible,
} from "../../../apps/api/src/billing/subscription-state";

describe("hasBillableSubscription", () => {
  it("is false without a subscription id", () => {
    expect(
      hasBillableSubscription({ creemSubscriptionId: null, status: "active" }),
    ).toBe(false);
    expect(hasBillableSubscription(null)).toBe(false);
    expect(hasBillableSubscription(undefined)).toBe(false);
  });

  it("is true while the subscription can still charge", () => {
    for (const status of ["active", "trialing", "past_due"]) {
      expect(
        hasBillableSubscription({ creemSubscriptionId: "sub_1", status }),
      ).toBe(true);
    }
  });

  it("is false once the subscription is winding down", () => {
    for (const status of ["scheduled_cancel", "canceled", "expired", null]) {
      expect(
        hasBillableSubscription({ creemSubscriptionId: "sub_1", status }),
      ).toBe(false);
    }
  });
});

describe("seat sync and units across plans", () => {
  it("syncs seats on starter and legacy team only, never growth/business/personal", () => {
    for (const plan of ["starter", "team"]) {
      expect(
        isSeatSyncEligible({
          creemSubscriptionId: "sub_1",
          creemProductId: "prod_1",
          plan,
          status: "active",
        }),
      ).toBe(true);
    }
    for (const plan of ["growth", "business", "personal", null]) {
      expect(
        isSeatSyncEligible({
          creemSubscriptionId: "sub_1",
          creemProductId: "prod_1",
          plan,
          status: "active",
        }),
      ).toBe(false);
    }
  });

  it("includes 2 members on starter before syncing extra seats", () => {
    expect(billableSeatUnitsForPlan("starter", 1)).toBe(1);
    expect(billableSeatUnitsForPlan("starter", 2)).toBe(1);
    expect(billableSeatUnitsForPlan("starter", 3)).toBe(2);
    expect(billableSeatUnitsForPlan("starter", 5)).toBe(4);
    expect(billableSeatUnitsForPlan("team", 3)).toBe(3);
    expect(billableSeatUnitsForPlan("growth", 10)).toBe(1);
    expect(billableSeatUnitsForPlan("business", 25)).toBe(1);
  });
});
