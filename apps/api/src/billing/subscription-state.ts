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
    billing.plan === "team" &&
    (SEAT_SYNC_STATUSES as readonly string[]).includes(billing.status ?? ""),
  );
}
