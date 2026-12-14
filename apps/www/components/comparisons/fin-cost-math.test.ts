import { describe, expect, it } from "vite-plus/test";
import {
  computeFinComparison,
  FIN_MAX_RESOLUTIONS,
  FIN_MIN_RESOLUTIONS,
} from "./fin-cost-math";

describe("computeFinComparison", () => {
  it("computes Fin $0.99/resolution vs Growth on 5,000 resolutions", () => {
    const result = computeFinComparison({
      resolutions: 5000,
      interval: "monthly",
      byok: false,
      seats: 5,
    });

    expect(result.finAiMonthly).toBe(4950);
    expect(result.seats).toBe(5);
    expect(result.bestPlan.tierId).toBe("growth");
    expect(result.bestPlan.totalMonthly).toBe(40);
    expect(result.monthlySavings).toBe(4910);
    expect(result.annualSavings).toBe(58920);
    expect(result.tierBreakdowns).toHaveLength(3);
    expect(result.tierBreakdowns[0]).toMatchObject({
      tierId: "starter",
      includedSeats: 2,
      extraSeats: 3,
      baseMonthly: 10,
      extraSeatCost: 12,
    });
  });

  it("drops AI overages to $0 when BYOK is enabled at 50,000 resolutions", () => {
    const standard = computeFinComparison({
      resolutions: 50000,
      interval: "monthly",
      byok: false,
      seats: 5,
    });
    const byok = computeFinComparison({
      resolutions: 50000,
      interval: "monthly",
      byok: true,
      seats: 5,
    });

    expect(standard.finAiMonthly).toBe(49500);
    expect(standard.bestPlan.tierId).toBe("business");
    expect(standard.bestPlan.totalMonthly).toBe(420);
    expect(byok.bestPlan.extraAiCost).toBe(0);
    expect(byok.bestPlan.totalMonthly).toBeLessThan(
      standard.bestPlan.totalMonthly,
    );
  });

  it("applies 20% annual discount and clamps out-of-range inputs", () => {
    const low = computeFinComparison({
      resolutions: 10,
      interval: "annual",
      byok: false,
      seats: 2,
    });
    const high = computeFinComparison({
      resolutions: 999999,
      interval: "annual",
      byok: false,
      seats: 5,
    });

    expect(low.resolutions).toBe(FIN_MIN_RESOLUTIONS);
    expect(low.bestPlan.tierId).toBe("starter");
    expect(low.bestPlan.totalMonthly).toBe(8);
    expect(high.resolutions).toBe(FIN_MAX_RESOLUTIONS);
  });
});
