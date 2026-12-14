import {
  estimateOptimalPlan,
  type PlanEstimate,
} from "@/components/roi-calculator/calc";
import { type Interval, tiers } from "@/lib/pricing";

export const FIN_PER_RESOLUTION = 0.99;
export const FIN_MIN_RESOLUTIONS = 500;
export const FIN_MAX_RESOLUTIONS = 50000;
export const FIN_STEP_RESOLUTIONS = 500;
export const FIN_DEFAULT_RESOLUTIONS = 5000;
export const FIN_DEFAULT_SEATS = 5;

const EXTRA_PACK_PRICE = 10;
const EXTRA_PACK_SIZE = 1000;
const STARTER_SEATS = 2;
const STARTER_EXTRA_SEAT = 4;

export type TierBreakdown = {
  tierId: "starter" | "growth" | "business";
  tierName: string;
  includedReplies: number;
  includedSeats: number | null;
  extraSeats: number;
  baseMonthly: number;
  extraSeatCost: number;
  extraAiCost: number;
  totalMonthly: number;
  isOptimal: boolean;
};

export type FinCostComparison = {
  resolutions: number;
  seats: number;
  interval: Interval;
  byok: boolean;
  finAiMonthly: number;
  bestPlan: PlanEstimate;
  tierBreakdowns: TierBreakdown[];
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  effectivePerResolution: number;
};

function clampResolutions(value: number): number {
  if (!Number.isFinite(value)) return FIN_DEFAULT_RESOLUTIONS;
  return Math.min(
    FIN_MAX_RESOLUTIONS,
    Math.max(FIN_MIN_RESOLUTIONS, Math.round(value)),
  );
}

function parseReplies(raw: string): number {
  const parsed = Number.parseInt(raw.replace(/,/g, ""), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function computeFinComparison(params: {
  resolutions: number;
  interval: Interval;
  byok: boolean;
  seats?: number;
}): FinCostComparison {
  const resolutions = clampResolutions(params.resolutions);
  const seats = Math.max(1, Math.round(params.seats ?? FIN_DEFAULT_SEATS));
  const finAiMonthly = Math.round(resolutions * FIN_PER_RESOLUTION);
  const bestPlan = estimateOptimalPlan(
    resolutions,
    seats,
    params.interval,
    params.byok,
  );

  const tierBreakdowns: TierBreakdown[] = tiers
    .filter(
      (
        tier,
      ): tier is typeof tier & { price: { monthly: number; annual: number } } =>
        tier.price !== null &&
        (tier.id === "starter" ||
          tier.id === "growth" ||
          tier.id === "business"),
    )
    .map((tier) => {
      const baseMonthly = tier.price[params.interval];
      const includedReplies = parseReplies(tier.aiReplies);
      const includedSeats = tier.id === "starter" ? STARTER_SEATS : null;
      const extraSeats =
        includedSeats !== null ? Math.max(0, seats - includedSeats) : 0;
      const extraSeatCost = extraSeats * STARTER_EXTRA_SEAT;
      const overage = params.byok
        ? 0
        : Math.max(0, resolutions - includedReplies);
      const extraAiCost =
        overage > 0
          ? Math.ceil(overage / EXTRA_PACK_SIZE) * EXTRA_PACK_PRICE
          : 0;

      return {
        tierId: tier.id as "starter" | "growth" | "business",
        tierName: tier.name,
        includedReplies,
        includedSeats,
        extraSeats,
        baseMonthly,
        extraSeatCost,
        extraAiCost,
        totalMonthly: baseMonthly + extraSeatCost + extraAiCost,
        isOptimal: tier.id === bestPlan.tierId,
      };
    });

  const monthlySavings = Math.max(0, finAiMonthly - bestPlan.totalMonthly);
  const annualSavings = monthlySavings * 12;
  const savingsPercent =
    finAiMonthly > 0 ? Math.round((monthlySavings / finAiMonthly) * 100) : 0;
  const effectivePerResolution =
    resolutions > 0 ? bestPlan.totalMonthly / resolutions : 0;

  return {
    resolutions,
    seats,
    interval: params.interval,
    byok: params.byok,
    finAiMonthly,
    bestPlan,
    tierBreakdowns,
    monthlySavings,
    annualSavings,
    savingsPercent,
    effectivePerResolution,
  };
}
