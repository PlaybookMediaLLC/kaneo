import { describe, expect, it } from "vite-plus/test";
import {
  getBillingPlanDisplayPrice,
  isKnownBillingPlanKey,
} from "./billing-plan-utils";

describe("billing-plan-utils", () => {
  it("recognizes active and legacy plan keys", () => {
    expect(isKnownBillingPlanKey("starter")).toBe(true);
    expect(isKnownBillingPlanKey("growth")).toBe(true);
    expect(isKnownBillingPlanKey("business")).toBe(true);
    expect(isKnownBillingPlanKey("enterprise")).toBe(true);
    expect(isKnownBillingPlanKey("personal")).toBe(true);
    expect(isKnownBillingPlanKey("team")).toBe(true);
    expect(isKnownBillingPlanKey("unknown")).toBe(false);
  });

  it("returns 20% off annual pricing for active tiers", () => {
    expect(getBillingPlanDisplayPrice("starter", "monthly").price).toBe("$10");
    expect(getBillingPlanDisplayPrice("starter", "annual")).toMatchObject({
      price: "$8",
      notePrice: "$96",
    });
    expect(getBillingPlanDisplayPrice("growth", "annual")).toMatchObject({
      price: "$32",
      notePrice: "$384",
    });
    expect(getBillingPlanDisplayPrice("business", "annual")).toMatchObject({
      price: "$96",
      notePrice: "$1,152",
    });
    expect(getBillingPlanDisplayPrice("enterprise", "monthly").custom).toBe(
      true,
    );
  });
});
