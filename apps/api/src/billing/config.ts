import { resolveFileSecret } from "../utils/file-secret";
import { isCloud } from "../utils/is-cloud";

export type PlanTier = "starter" | "growth" | "business";
export type LegacyPlan = "personal" | "team";
export type Plan = PlanTier | LegacyPlan;
export type BillingInterval = "monthly" | "annual";
export type CheckoutKind = "subscription" | "ai_replies_1000";

export const AI_REPLY_OVERAGE_PACK_CREDITS = 1_000;
export const AI_REPLIES_1000_ENV_KEY = "CREEM_PRODUCT_AI_REPLIES_1000";

const ALL_PLANS: readonly Plan[] = [
  "starter",
  "growth",
  "business",
  "personal",
  "team",
];

const PRODUCT_ENV_KEYS: Record<Plan, Record<BillingInterval, string>> = {
  starter: {
    monthly: "CREEM_PRODUCT_STARTER_MONTHLY",
    annual: "CREEM_PRODUCT_STARTER_ANNUAL",
  },
  growth: {
    monthly: "CREEM_PRODUCT_GROWTH_MONTHLY",
    annual: "CREEM_PRODUCT_GROWTH_ANNUAL",
  },
  business: {
    monthly: "CREEM_PRODUCT_BUSINESS_MONTHLY",
    annual: "CREEM_PRODUCT_BUSINESS_ANNUAL",
  },
  personal: {
    monthly: "CREEM_PRODUCT_PERSONAL_MONTHLY",
    annual: "CREEM_PRODUCT_PERSONAL_ANNUAL",
  },
  team: {
    monthly: "CREEM_PRODUCT_TEAM_MONTHLY",
    annual: "CREEM_PRODUCT_TEAM_ANNUAL",
  },
};

export function isBillingEnabled() {
  return Boolean(isCloud() && creemApiKey() && creemWebhookSecret());
}

export function creemApiBaseUrl() {
  return process.env.CREEM_TEST_MODE === "true"
    ? "https://test-api.creem.io"
    : "https://api.creem.io";
}

export function creemApiKey() {
  return resolveFileSecret("CREEM_API_KEY") ?? "";
}

export function creemWebhookSecret() {
  return resolveFileSecret("CREEM_WEBHOOK_SECRET") ?? "";
}

export function trialDays() {
  const parsed = Number.parseInt(process.env.BILLING_TRIAL_DAYS ?? "14", 10);
  return Number.isNaN(parsed) ? 14 : parsed;
}

export function foundingCutoff(): Date | null {
  const raw = process.env.BILLING_FOUNDING_CUTOFF;
  if (!raw) {
    return null;
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function aiRepliesPackProductId(): string | null {
  return process.env[AI_REPLIES_1000_ENV_KEY]?.trim() || null;
}

export function isAiRepliesPackProductId(productId: string): boolean {
  const configured = aiRepliesPackProductId();
  return Boolean(configured && configured === productId);
}

export function productIdFor(
  plan: Plan,
  interval: BillingInterval,
): string | null {
  return process.env[PRODUCT_ENV_KEYS[plan][interval]] ?? null;
}

export function planForProductId(
  productId: string,
): { plan: Plan; interval: BillingInterval } | null {
  for (const plan of ALL_PLANS) {
    for (const interval of ["monthly", "annual"] as const) {
      if (process.env[PRODUCT_ENV_KEYS[plan][interval]] === productId) {
        return { plan, interval };
      }
    }
  }
  return null;
}
