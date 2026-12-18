import { describe, expect, it } from "vite-plus/test";
import {
  calculateRoi,
  DEFAULT_ROI_INPUTS,
  decodeRoiParams,
  encodeRoiParams,
  selectOptimalMonthlyPlan,
} from "./calc";

describe("roi calculator math", () => {
  it("picks Starter for small teams and Growth/Business as seats or volume scale", () => {
    expect(selectOptimalMonthlyPlan(800, 2, false)).toEqual({
      tierId: "starter",
      tierName: "Starter",
      monthlyCost: 8,
    });
    expect(selectOptimalMonthlyPlan(3500, 8, false)).toEqual({
      tierId: "growth",
      tierName: "Growth",
      monthlyCost: 32,
    });
    expect(selectOptimalMonthlyPlan(18000, 15, false)).toEqual({
      tierId: "business",
      tierName: "Business",
      monthlyCost: 96,
    });
  });

  it("drops AI overage to zero when BYOK is enabled", () => {
    const metered = selectOptimalMonthlyPlan(25000, 10, false);
    const byok = selectOptimalMonthlyPlan(25000, 10, true);
    expect(byok.monthlyCost).toBeLessThan(metered.monthlyCost);
    expect(byok.tierId).toBe("growth");
    expect(byok.monthlyCost).toBe(32);
  });

  it("computes consistent 3-year totals matching the sum of annual rows", () => {
    const result = calculateRoi(DEFAULT_ROI_INPUTS);
    const sumSoftware = result.years.reduce((s, r) => s + r.softwareSavings, 0);
    const sumProd = result.years.reduce((s, r) => s + r.productivityValue, 0);
    const sumPlatform = result.years.reduce(
      (s, r) => s + r.platformSoftwareCost,
      0,
    );

    expect(result.threeYearSoftwareSavings).toBe(sumSoftware);
    expect(result.threeYearProductivityValue).toBe(sumProd);
    expect(result.threeYearTotalSavings).toBe(sumSoftware + sumProd);
    expect(result.threeYearPlatformCost).toBe(sumPlatform);
    expect(result.threeYearTotalSavings).toBeGreaterThan(0);
    expect(result.roiPercent).toBeGreaterThan(100);
    expect(result.agentsFreed).toBeGreaterThan(0);
  });

  it("increases 3-year savings as resolution rate rises", () => {
    const low = calculateRoi({ ...DEFAULT_ROI_INPUTS, resolutionRate: 30 });
    const high = calculateRoi({ ...DEFAULT_ROI_INPUTS, resolutionRate: 70 });
    expect(high.threeYearTotalSavings).toBeGreaterThan(
      low.threeYearTotalSavings,
    );
    expect(high.hoursFreedPerYear).toBeGreaterThan(low.hoursFreedPerYear);
  });

  it("round-trips shareable URL query parameters and clamps out-of-range values", () => {
    const custom = {
      conversationsPerMonth: 15000,
      teammates: 24,
      annualCostPerEmployee: 85000,
      resolutionRate: 65,
      stack: "zendesk" as const,
      byok: true,
    };
    const encoded = encodeRoiParams(custom);
    expect(decodeRoiParams(`?${encoded}`)).toEqual(custom);

    const clamped = decodeRoiParams(
      "?conv=999999&team=0&cost=1&res=120&stack=unknown&byok=0",
    );
    expect(clamped).toEqual({
      conversationsPerMonth: 50000,
      teammates: 1,
      annualCostPerEmployee: 35000,
      resolutionRate: 85,
      stack: "intercom-fin",
      byok: false,
    });
  });
});
