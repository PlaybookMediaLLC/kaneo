import { and, eq, gt, sql } from "drizzle-orm";
import db from "../../database";
import { workspaceBillingTable } from "../../database/schema";
import type { DbOrTx } from "../../project-access/db-or-tx";
import { isBillingEnabled, type PlanTier } from "../config";
import { computeEntitlement } from "./get-workspace-billing";

const AI_REPLY_LIMITS: Record<PlanTier, number> = {
  starter: 1_000,
  growth: 5_000,
  business: 20_000,
};

const TIER_RANK: Record<PlanTier | "enterprise", number> = {
  starter: 1,
  growth: 2,
  business: 3,
  enterprise: 4,
};

function normalizePlan(
  plan: string | null | undefined,
): PlanTier | "enterprise" | null {
  if (plan === "enterprise") return "enterprise";
  if (plan === "business") return "business";
  if (plan === "growth" || plan === "team") return "growth";
  if (plan === "starter" || plan === "personal") return "starter";
  return null;
}

/**
 * Monthly included AI replies for a plan.
 * Returns `null` when unlimited (billing disabled, founding workspace, or enterprise).
 */
export function getPlanAiReplyLimit(
  plan: string | null | undefined,
  foundingFree: boolean,
  billingEnabled: boolean,
): number | null {
  if (!billingEnabled || foundingFree) {
    return null;
  }
  const normalized = normalizePlan(plan);
  if (normalized === "enterprise") {
    return null;
  }
  if (!normalized) {
    return AI_REPLY_LIMITS.starter;
  }
  return AI_REPLY_LIMITS[normalized];
}

/**
 * Included workspace member limit for a plan.
 * Returns `2` for Starter / legacy Personal; `null` (unlimited) for Growth, Business, Enterprise, founding, or billing-disabled.
 */
export function getPlanMemberLimit(
  plan: string | null | undefined,
  foundingFree: boolean,
  billingEnabled: boolean,
): number | null {
  if (!billingEnabled || foundingFree) {
    return null;
  }
  const normalized = normalizePlan(plan);
  if (normalized === "starter") {
    return 2;
  }
  return null;
}

/** Pure helper checking whether `plan` satisfies `requiredTier`. */
export function planSatisfiesTier(
  plan: string | null | undefined,
  requiredTier: PlanTier,
  foundingFree: boolean,
  billingEnabled: boolean,
): boolean {
  if (!billingEnabled || foundingFree) {
    return true;
  }
  const normalized = normalizePlan(plan) ?? "starter";
  return TIER_RANK[normalized] >= TIER_RANK[requiredTier];
}

export type AiReplyQuotaResult =
  | {
      allowed: true;
      byokExempt: true;
      source: "byok";
      remaining: null;
    }
  | {
      allowed: true;
      byokExempt: false;
      source: "unlimited" | "included" | "overage";
      remaining: number | null;
    }
  | {
      allowed: false;
      byokExempt: false;
      source: "exhausted";
      remaining: 0;
      reason: "ai_reply_quota_exceeded";
    };

export type CheckAiReplyQuotaInput = {
  workspaceId: string;
  usedThisMonth: number;
  isByok: boolean;
  consume?: boolean;
};

async function consumeOverageCredit(
  workspaceId: string,
  database: DbOrTx,
): Promise<AiReplyQuotaResult> {
  const [consumed] = await database
    .update(workspaceBillingTable)
    .set({
      aiReplyCredits: sql`${workspaceBillingTable.aiReplyCredits} - 1`,
    })
    .where(
      and(
        eq(workspaceBillingTable.workspaceId, workspaceId),
        gt(workspaceBillingTable.aiReplyCredits, 0),
      ),
    )
    .returning({ aiReplyCredits: workspaceBillingTable.aiReplyCredits });

  if (consumed) {
    return {
      allowed: true,
      byokExempt: false,
      source: "overage",
      remaining: consumed.aiReplyCredits,
    };
  }
  return {
    allowed: false,
    byokExempt: false,
    source: "exhausted",
    remaining: 0,
    reason: "ai_reply_quota_exceeded",
  };
}

function resolveOveragePeek(credits: number): AiReplyQuotaResult {
  if (credits > 0) {
    return {
      allowed: true,
      byokExempt: false,
      source: "overage",
      remaining: credits,
    };
  }
  return {
    allowed: false,
    byokExempt: false,
    source: "exhausted",
    remaining: 0,
    reason: "ai_reply_quota_exceeded",
  };
}

/**
 * Checks whether a workspace may send an AI reply under its plan's monthly included
 * allowance or purchased non-expiring overage credits.
 *
 * BYOK (`isByok: true`) is ALWAYS exempt, unlimited, and never consumes credits.
 * When `consume: true` and the monthly allowance is exhausted, atomically decrements
 * `workspace_billing.ai_reply_credits` via a conditional `WHERE ai_reply_credits > 0` UPDATE.
 */
export async function checkAiReplyQuota(
  input: CheckAiReplyQuotaInput,
  database: DbOrTx = db,
): Promise<AiReplyQuotaResult> {
  if (input.isByok) {
    return { allowed: true, byokExempt: true, source: "byok", remaining: null };
  }
  if (!isBillingEnabled()) {
    return {
      allowed: true,
      byokExempt: false,
      source: "unlimited",
      remaining: null,
    };
  }

  const [billing] = await database
    .select({
      foundingFree: workspaceBillingTable.foundingFree,
      plan: workspaceBillingTable.plan,
      aiReplyCredits: workspaceBillingTable.aiReplyCredits,
    })
    .from(workspaceBillingTable)
    .where(eq(workspaceBillingTable.workspaceId, input.workspaceId))
    .limit(1);

  const limit = getPlanAiReplyLimit(
    billing?.plan ?? null,
    billing?.foundingFree ?? false,
    true,
  );
  if (limit === null) {
    return {
      allowed: true,
      byokExempt: false,
      source: "unlimited",
      remaining: null,
    };
  }

  const used = Math.max(0, input.usedThisMonth);
  if (used < limit) {
    return {
      allowed: true,
      byokExempt: false,
      source: "included",
      remaining: Math.max(0, limit - used - (input.consume ? 1 : 0)),
    };
  }

  return input.consume
    ? consumeOverageCredit(input.workspaceId, database)
    : resolveOveragePeek(billing?.aiReplyCredits ?? 0);
}

/** Checks whether a workspace currently holds an active entitlement at or above `requiredTier`. */
export async function hasPlanTier(
  workspaceId: string,
  requiredTier: PlanTier,
  database: DbOrTx = db,
): Promise<boolean> {
  if (!isBillingEnabled()) {
    return true;
  }

  const [billing] = await database
    .select({
      foundingFree: workspaceBillingTable.foundingFree,
      plan: workspaceBillingTable.plan,
      status: workspaceBillingTable.status,
      currentPeriodEnd: workspaceBillingTable.currentPeriodEnd,
      trialEndsAt: workspaceBillingTable.trialEndsAt,
    })
    .from(workspaceBillingTable)
    .where(eq(workspaceBillingTable.workspaceId, workspaceId))
    .limit(1);

  if (!billing) {
    return requiredTier === "starter";
  }

  const entitlement = computeEntitlement(billing);
  if (!entitlement.active) {
    return false;
  }

  return planSatisfiesTier(
    billing.plan,
    requiredTier,
    billing.foundingFree,
    true,
  );
}
