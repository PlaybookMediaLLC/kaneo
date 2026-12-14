export const ACTIVE_ENTITLEMENT_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "scheduled_cancel",
]);

export const PAID_THROUGH_PERIOD_STATUSES = new Set(["canceled"]);

export const BILLABLE_SUBSCRIPTION_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
]);

export const SEAT_SYNC_STATUSES = ["active", "trialing"] as const;

export const SEAT_SYNC_PLANS = new Set(["team", "starter"]);

export const CHECKOUT_BLOCKING_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "scheduled_cancel",
]);

export type SubscriptionState = {
  creemSubscriptionId: string | null;
  status: string | null;
};

export function hasBillableSubscription(
  billing: SubscriptionState | null | undefined,
) {
  if (!billing?.creemSubscriptionId) {
    return false;
  }

  return BILLABLE_SUBSCRIPTION_STATUSES.has(billing.status ?? "");
}

export function blocksNewCheckout(
  billing: Pick<SubscriptionState, "status"> | null | undefined,
) {
  return CHECKOUT_BLOCKING_STATUSES.has(billing?.status ?? "");
}

export function isSeatSyncEligible(
  billing:
    | (SubscriptionState & {
        creemProductId: string | null;
        plan: string | null;
      })
    | null
    | undefined,
) {
  return Boolean(
    billing?.creemSubscriptionId &&
    billing.creemProductId &&
    SEAT_SYNC_PLANS.has(billing.plan ?? "") &&
    (SEAT_SYNC_STATUSES as readonly string[]).includes(billing.status ?? ""),
  );
}

/**
 * Computes Creem subscription seat units for a plan given the workspace's billable members.
 * - `starter`: 2 included members; extra seats synced above 2 (1 base unit + extra seats).
 * - legacy `team`: billed per billable member (at least 1).
 * - `growth`, `business`, legacy `personal`: flat 1 unit.
 */
export function billableSeatUnitsForPlan(
  plan: string | null | undefined,
  billableSeats: number,
): number {
  if (plan === "team") {
    return Math.max(1, billableSeats);
  }
  if (plan === "starter") {
    return 1 + Math.max(0, billableSeats - 2);
  }
  return 1;
}
