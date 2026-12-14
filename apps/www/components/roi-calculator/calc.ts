import { type Interval, tiers } from "@/lib/pricing";

export type StackId = "intercom-fin" | "zendesk" | "helpscout" | "freshdesk";

export type StackPreset = {
  id: StackId;
  name: string;
  seatMonthly: number;
  perResolution: number;
  note: string;
};

export const STACK_PRESETS: Record<StackId, StackPreset> = {
  "intercom-fin": {
    id: "intercom-fin",
    name: "Intercom + Fin",
    seatMonthly: 39,
    perResolution: 0.99,
    note: "$39/seat helpdesk + $0.99 per AI resolution",
  },
  zendesk: {
    id: "zendesk",
    name: "Zendesk Suite + AI",
    seatMonthly: 55,
    perResolution: 1.5,
    note: "$55/seat Suite Team + $1.50 per automated resolution",
  },
  helpscout: {
    id: "helpscout",
    name: "Help Scout + AI Answers",
    seatMonthly: 25,
    perResolution: 0.75,
    note: "$25/seat Standard + $0.75 per AI resolution",
  },
  freshdesk: {
    id: "freshdesk",
    name: "Freshdesk Pro + Freddy AI",
    seatMonthly: 49,
    perResolution: 0.49,
    note: "$49/seat Pro + ~$0.49 per AI session",
  },
};

export type RoiInputs = {
  conversationsPerMonth: number;
  teammates: number;
  annualCostPerEmployee: number;
  resolutionRate: number;
  stack: StackId;
  byok: boolean;
};

export const DEFAULT_ROI_INPUTS: RoiInputs = {
  conversationsPerMonth: 6000,
  teammates: 10,
  annualCostPerEmployee: 65000,
  resolutionRate: 52,
  stack: "intercom-fin",
  byok: false,
};

export type YearRow = {
  year: 1 | 2 | 3;
  effectiveResolutionRate: number;
  aiResolutionsPerYear: number;
  legacySoftwareCost: number;
  platformSoftwareCost: number;
  softwareSavings: number;
  productivityValue: number;
  totalNetBenefit: number;
};

export type RoiResult = {
  recommendedTierId: "starter" | "growth" | "business";
  recommendedTierName: string;
  platformMonthlyCost: number;
  legacyMonthlyCost: number;
  aiResolvedPerMonth: number;
  hoursFreedPerYear: number;
  agentsFreed: number;
  threeYearSoftwareSavings: number;
  threeYearProductivityValue: number;
  threeYearTotalSavings: number;
  threeYearPlatformCost: number;
  roiPercent: number;
  years: [YearRow, YearRow, YearRow];
};

const EXTRA_PACK_PRICE = 10;
const EXTRA_PACK_SIZE = 1000;
const STARTER_SEATS = 2;
const STARTER_EXTRA_SEAT = 4;
const MINUTES_PER_TICKET = 8;
const WORKING_HOURS_PER_YEAR = 1920;

function parseReplies(raw: string): number {
  const n = Number.parseInt(raw.replace(/,/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}

export type PlanEstimate = {
  tierId: "starter" | "growth" | "business";
  tierName: string;
  baseMonthly: number;
  extraSeatCost: number;
  extraAiCost: number;
  includedReplies: number;
  overageReplies: number;
  totalMonthly: number;
};

export function estimateOptimalPlan(
  aiRepliesPerMonth: number,
  teammates: number,
  interval: Interval,
  byok: boolean,
): PlanEstimate {
  const paid = tiers.filter(
    (
      tier,
    ): tier is typeof tier & { price: { monthly: number; annual: number } } =>
      tier.price !== null &&
      (tier.id === "starter" || tier.id === "growth" || tier.id === "business"),
  );

  const candidates: PlanEstimate[] = paid.map((tier) => {
    const baseMonthly = tier.price[interval];
    const includedReplies = parseReplies(tier.aiReplies);
    const extraSeatCost =
      tier.id === "starter"
        ? Math.max(0, teammates - STARTER_SEATS) * STARTER_EXTRA_SEAT
        : 0;
    const overageReplies = byok
      ? 0
      : Math.max(0, aiRepliesPerMonth - includedReplies);
    const extraAiCost =
      overageReplies > 0
        ? Math.ceil(overageReplies / EXTRA_PACK_SIZE) * EXTRA_PACK_PRICE
        : 0;
    return {
      tierId: tier.id as "starter" | "growth" | "business",
      tierName: tier.name,
      baseMonthly,
      extraSeatCost,
      extraAiCost,
      includedReplies,
      overageReplies,
      totalMonthly: baseMonthly + extraSeatCost + extraAiCost,
    };
  });

  // Prefer the lowest monthly total; break ties toward higher-included tier.
  return candidates.reduce((best, candidate) => {
    if (candidate.totalMonthly < best.totalMonthly) return candidate;
    if (
      candidate.totalMonthly === best.totalMonthly &&
      candidate.includedReplies > best.includedReplies
    ) {
      return candidate;
    }
    return best;
  });
}

export function selectOptimalMonthlyPlan(
  aiRepliesPerMonth: number,
  teammates: number,
  byok: boolean,
): {
  tierId: "starter" | "growth" | "business";
  tierName: string;
  monthlyCost: number;
} {
  const best = estimateOptimalPlan(
    aiRepliesPerMonth,
    teammates,
    "annual",
    byok,
  );
  return {
    tierId: best.tierId,
    tierName: best.tierName,
    monthlyCost: best.totalMonthly,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function calculateRoi(rawInputs: RoiInputs): RoiResult {
  const conversationsPerMonth = clamp(
    Math.round(rawInputs.conversationsPerMonth),
    200,
    200000,
  );
  const teammates = clamp(Math.round(rawInputs.teammates), 1, 250);
  const annualCostPerEmployee = clamp(
    Math.round(rawInputs.annualCostPerEmployee),
    25000,
    250000,
  );
  const resolutionRate = clamp(Math.round(rawInputs.resolutionRate), 10, 90);
  const stack = STACK_PRESETS[rawInputs.stack] ?? STACK_PRESETS["intercom-fin"];
  const byok = Boolean(rawInputs.byok);

  const aiResolvedPerMonth = Math.round(
    conversationsPerMonth * (resolutionRate / 100),
  );
  const plan = selectOptimalMonthlyPlan(aiResolvedPerMonth, teammates, byok);
  const legacyMonthlyCost = Math.round(
    teammates * stack.seatMonthly + aiResolvedPerMonth * stack.perResolution,
  );

  const hoursFreedPerYear = Math.round(
    (aiResolvedPerMonth * 12 * MINUTES_PER_TICKET) / 60,
  );
  const rawAgentsFreed = hoursFreedPerYear / WORKING_HOURS_PER_YEAR;
  const agentsFreed = Number(Math.min(teammates, rawAgentsFreed).toFixed(1));

  // Conservative 3-year ramp: Year 1 onboarding (85%), Year 2 steady state (100%),
  // Year 3 knowledge & Teach Loop compounding (108%, capped at 90% resolution).
  const rampMultipliers: readonly [1 | 2 | 3, number][] = [
    [1, 0.85],
    [2, 1.0],
    [3, 1.08],
  ];

  const yearRows = rampMultipliers.map(([year, mult]): YearRow => {
    const effectiveResolutionRate = Math.min(
      90,
      Math.round(resolutionRate * mult),
    );
    const monthlyResolved = Math.round(
      conversationsPerMonth * (effectiveResolutionRate / 100),
    );
    const aiResolutionsPerYear = monthlyResolved * 12;
    const yearPlan = selectOptimalMonthlyPlan(monthlyResolved, teammates, byok);
    const platformSoftwareCost = yearPlan.monthlyCost * 12;
    const legacySoftwareCost = Math.round(
      (teammates * stack.seatMonthly + monthlyResolved * stack.perResolution) *
        12,
    );
    const softwareSavings = legacySoftwareCost - platformSoftwareCost;
    const yearHours = (aiResolutionsPerYear * MINUTES_PER_TICKET) / 60;
    const yearFte = Math.min(teammates, yearHours / WORKING_HOURS_PER_YEAR);
    const productivityValue = Math.round(yearFte * annualCostPerEmployee);

    return {
      year,
      effectiveResolutionRate,
      aiResolutionsPerYear,
      legacySoftwareCost,
      platformSoftwareCost,
      softwareSavings,
      productivityValue,
      totalNetBenefit: softwareSavings + productivityValue,
    };
  }) as [YearRow, YearRow, YearRow];

  const threeYearSoftwareSavings = yearRows.reduce(
    (sum, r) => sum + r.softwareSavings,
    0,
  );
  const threeYearProductivityValue = yearRows.reduce(
    (sum, r) => sum + r.productivityValue,
    0,
  );
  const threeYearTotalSavings =
    threeYearSoftwareSavings + threeYearProductivityValue;
  const threeYearPlatformCost = yearRows.reduce(
    (sum, r) => sum + r.platformSoftwareCost,
    0,
  );
  const roiPercent = Math.round(
    (threeYearTotalSavings / Math.max(1, threeYearPlatformCost)) * 100,
  );

  return {
    recommendedTierId: plan.tierId,
    recommendedTierName: plan.tierName,
    platformMonthlyCost: plan.monthlyCost,
    legacyMonthlyCost,
    aiResolvedPerMonth,
    hoursFreedPerYear,
    agentsFreed,
    threeYearSoftwareSavings,
    threeYearProductivityValue,
    threeYearTotalSavings,
    threeYearPlatformCost,
    roiPercent,
    years: yearRows,
  };
}

export function encodeRoiParams(inputs: RoiInputs): string {
  const params = new URLSearchParams();
  params.set("conv", String(inputs.conversationsPerMonth));
  params.set("team", String(inputs.teammates));
  params.set("cost", String(inputs.annualCostPerEmployee));
  params.set("res", String(inputs.resolutionRate));
  params.set("stack", inputs.stack);
  if (inputs.byok) params.set("byok", "1");
  return params.toString();
}

export function decodeRoiParams(search: string): RoiInputs {
  const params = new URLSearchParams(search);
  const parseIntOr = (
    key: string,
    fallback: number,
    min: number,
    max: number,
  ) => {
    const raw = params.get(key);
    if (!raw) return fallback;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return fallback;
    return clamp(parsed, min, max);
  };

  const stackParam = params.get("stack");
  const stack: StackId =
    stackParam && stackParam in STACK_PRESETS
      ? (stackParam as StackId)
      : DEFAULT_ROI_INPUTS.stack;

  return {
    conversationsPerMonth: parseIntOr(
      "conv",
      DEFAULT_ROI_INPUTS.conversationsPerMonth,
      500,
      50000,
    ),
    teammates: parseIntOr("team", DEFAULT_ROI_INPUTS.teammates, 1, 100),
    annualCostPerEmployee: parseIntOr(
      "cost",
      DEFAULT_ROI_INPUTS.annualCostPerEmployee,
      35000,
      140000,
    ),
    resolutionRate: parseIntOr(
      "res",
      DEFAULT_ROI_INPUTS.resolutionRate,
      20,
      85,
    ),
    stack,
    byok: params.get("byok") === "1",
  };
}
