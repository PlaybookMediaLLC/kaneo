import { brand } from "@kaneo/branding";

export type ActiveBillingPlanKey =
  | "starter"
  | "growth"
  | "business"
  | "enterprise";
export type LegacyBillingPlanKey = "personal" | "team";
export type BillingPlanKey = ActiveBillingPlanKey | LegacyBillingPlanKey;
export type CheckoutBillingPlanKey =
  | "starter"
  | "growth"
  | "business"
  | LegacyBillingPlanKey;
export type BillingIntervalKey = "monthly" | "annual";
export type BillingCheckoutKind = "subscription" | "ai_replies_1000";
export type BillingStatusVariant =
  | "success"
  | "warning"
  | "error"
  | "secondary";

export type BillingPlan = {
  plan: BillingPlanKey;
  monthly: string;
  annual: string;
  annualPerMonth: string;
  amount: Record<BillingIntervalKey, number>;
  aiRepliesIncluded: number | null;
  memberLimit: number | null;
  recommended?: boolean;
  customPricing?: boolean;
  legacy?: boolean;
  contactHref?: string;
  features: string[];
};

export const AI_REPLIES_TOPUP = {
  kind: "ai_replies_1000" as const,
  replies: 1000,
  priceUsd: 10,
  priceDisplay: "$10",
};

export const ACTIVE_BILLING_PLANS: BillingPlan[] = [
  {
    plan: "starter",
    monthly: "$10",
    annual: "$96",
    annualPerMonth: "$8",
    amount: { monthly: 10, annual: 96 },
    aiRepliesIncluded: 1000,
    memberLimit: 2,
    features: [
      "aiReplies1000",
      "twoMembers",
      "inboxChannels",
      "helpCenterStatus",
      "feedbackBoards",
      "projectBoards",
      "coreReporting",
    ],
  },
  {
    plan: "growth",
    monthly: "$40",
    annual: "$384",
    annualPerMonth: "$32",
    amount: { monthly: 40, annual: 384 },
    aiRepliesIncluded: 5000,
    memberLimit: null,
    recommended: true,
    features: [
      "aiReplies5000",
      "unlimitedMembersNoSeatFees",
      "copilotDrafts",
      "autopilotRequests",
      "integrationsApiMcp",
      "customDomainHelpCenter",
      "removeBranding",
    ],
  },
  {
    plan: "business",
    monthly: "$120",
    annual: "$1,152",
    annualPerMonth: "$96",
    amount: { monthly: 120, annual: 1152 },
    aiRepliesIncluded: 20000,
    memberLimit: null,
    features: [
      "aiReplies20000",
      "macrosSlaWorkflows",
      "aiActionsBudgets",
      "advancedAnalytics",
      "multipleBrands",
      "retentionPolicies",
      "prioritySupport",
    ],
  },
  {
    plan: "enterprise",
    monthly: "",
    annual: "",
    annualPerMonth: "",
    amount: { monthly: 0, annual: 0 },
    aiRepliesIncluded: null,
    memberLimit: null,
    customPricing: true,
    contactHref: `${brand.publicUrl}/contact-sales`,
    features: [
      "customAiVolume",
      "dedicatedInstance",
      "euHosting",
      "ssoIdentity",
      "customDomainApp",
      "dailyBackups",
      "directLineSupport",
    ],
  },
];

export const LEGACY_BILLING_PLANS: BillingPlan[] = [
  {
    plan: "personal",
    monthly: "$4",
    annual: "$40",
    annualPerMonth: "$3.33",
    amount: { monthly: 4, annual: 40 },
    aiRepliesIncluded: null,
    memberLimit: 1,
    legacy: true,
    features: ["singleUser", "unlimitedProjects", "backups", "emailSupport"],
  },
  {
    plan: "team",
    monthly: "$5",
    annual: "$50",
    annualPerMonth: "$4.17",
    amount: { monthly: 5, annual: 50 },
    aiRepliesIncluded: null,
    memberLimit: null,
    legacy: true,
    features: [
      "unlimitedMembers",
      "unlimitedProjects",
      "roles",
      "backups",
      "prioritySupport",
    ],
  },
];

export const BILLING_PLANS: BillingPlan[] = [
  ...ACTIVE_BILLING_PLANS,
  ...LEGACY_BILLING_PLANS,
];

export const BILLING_INTERVALS: BillingIntervalKey[] = ["monthly", "annual"];

export const BILLING_STATUS_VARIANT: Record<string, BillingStatusVariant> = {
  active: "success",
  trialing: "success",
  past_due: "warning",
  scheduled_cancel: "warning",
  canceled: "error",
  expired: "error",
  paused: "secondary",
};

export const TRIAL_ENDING_DAYS = 3;

export const TRIAL_CARD_DISMISS_KEY = "kaneo:trial-card-dismissed";
