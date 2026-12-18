import {
  BILLING_PLANS,
  type BillingIntervalKey,
  type BillingPlan,
  type BillingPlanKey,
} from "@/constants/billing";

const KNOWN_PLAN_KEYS = new Set<string>(BILLING_PLANS.map((p) => p.plan));

export function isKnownBillingPlanKey(value: unknown): value is BillingPlanKey {
  return typeof value === "string" && KNOWN_PLAN_KEYS.has(value);
}

export function findBillingPlan(
  value: string | null | undefined,
): BillingPlan | undefined {
  if (!value) return undefined;
  return BILLING_PLANS.find((entry) => entry.plan === value);
}

export function getBillingPlanDisplayPrice(
  plan: BillingPlanKey,
  interval: BillingIntervalKey,
) {
  const definition = findBillingPlan(plan);
  if (!definition) throw new Error(`Unknown billing plan: ${plan}`);

  if (definition.customPricing) {
    return {
      custom: true as const,
      price: "",
      suffixKey: "settings:billing.price.custom",
      noteKey: "settings:billing.price.customNote",
      notePrice: "",
    };
  }

  const isLegacyTeam = plan === "team";
  const isAnnual = interval === "annual";

  if (definition.legacy) {
    return {
      custom: false as const,
      price: isAnnual ? definition.annual : definition.monthly,
      suffixKey: isLegacyTeam
        ? isAnnual
          ? "settings:billing.price.perUserYear"
          : "settings:billing.price.perUserMonth"
        : isAnnual
          ? "settings:billing.price.perYear"
          : "settings:billing.price.perMonth",
      noteKey: isAnnual
        ? isLegacyTeam
          ? "settings:billing.price.billedYearlyPerUser"
          : "settings:billing.price.billedYearly"
        : "settings:billing.price.billedMonthly",
      notePrice: definition.annualPerMonth,
    };
  }

  return {
    custom: false as const,
    price: isAnnual ? definition.annualPerMonth : definition.monthly,
    suffixKey: "settings:billing.price.perMonth",
    noteKey: isAnnual
      ? "settings:billing.price.billedYearlyTotal"
      : "settings:billing.price.billedMonthly",
    notePrice: definition.annual,
  };
}
